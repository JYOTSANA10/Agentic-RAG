import { authenticateToken, type AuthenticatedRequest } from './middleware/auth';
import { demo } from '../services/demo';
import { requestCode, consumeCode } from '../services/otp';
import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../services/prisma';

export const authRouter = Router();

const emailSchema = z.string().trim().max(254).email().toLowerCase();

function registrationError(email: string) {
  if (demo) return;
  const domain = process.env.SIGNUP_DOMAIN?.trim().toLowerCase();
  if (!domain) return;
  if (domain === 'closed') return 'Registration is closed. Ask the workspace administrator to enable sign-up.';
  if (email.split('@')[1] !== domain) return 'Use an approved work email or ask the workspace administrator for access.';
}
const passwordSchema = z.string().min(8).refine(p=>Buffer.byteLength(p)<=72);
authRouter.post(['/register/code','/reset/code'], async (req, res) => {
  const parsed = emailSchema.safeParse(req.body?.email);
  if (!parsed.success) { res.status(400).json({ error: 'Enter a valid email.' }); return; }
  try {
    const reset = req.path === '/reset/code';
    const error = !reset && registrationError(parsed.data);
    if (error) { res.status(403).json({ error }); return; }
    if (!await requestCode(parsed.data, reset ? 'reset' : 'signup')) {
      res.status(429).json({ error: 'Wait one minute before requesting another code.' }); return;
    }
    res.status(202).json({ sent: true });
  } catch {
    res.status(503).json({ error: 'Email delivery is unavailable. Contact the administrator.' });
  }
});

const RegisterSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/),
  password: passwordSchema,
  name: z.string().trim().min(1).max(100),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, name, code } = RegisterSchema.parse(req.body);
    const error = registrationError(email);
    if (error) { res.status(403).json({ error }); return; }
    if (!consumeCode(email, code)) {
      res.status(400).json({ error: 'Invalid or expired code. Request a new code after five attempts.' }); return;
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) { res.status(400).json({ error: 'Email already registered' }); return; }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { email, passwordHash, name },
      select: { id: true, email: true, name: true, role: true, createdAt: true, sessionVersion:true },
    });
    const token = jwt.sign({ userId: user.id, role: user.role, version: user.sessionVersion }, process.env.JWT_SECRET!, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (err: any) {
    if (err instanceof z.ZodError) { res.status(400).json({ error: 'Validation failed', details: err.errors }); return; }
    console.error('Register error:', err?.message || err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = LoginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } }) ??
      await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
    if (!user || !ok) {
      res.status(401).json({ error: 'Invalid email or password' }); return;
    }
    const token = jwt.sign({ userId: user.id, role: user.role, version: user.sessionVersion }, process.env.JWT_SECRET!, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err: any) {
    if (err instanceof z.ZodError) { res.status(400).json({ error: 'Validation failed', details: err.errors }); return; }
    console.error('Login error:', err?.message || err);
    res.status(500).json({ error: 'Login failed' });
  }
});

const dummyHash = bcrypt.hashSync('invalid-account',12);
authRouter.get('/me',authenticateToken,async(req:AuthenticatedRequest,res,next)=>{
  try {
    const user = await prisma.user.findUnique({where:{id:req.userId},select:{id:true,name:true,email:true,role:true}});
    res.json({user});
  }catch(e){next(e);}
});

authRouter.post('/reset',async(req,res,next)=>{
  const input=z.object({email:emailSchema,code:z.string().regex(/^\d{6}$/),password:passwordSchema}).safeParse(req.body);
  if(!input.success || !consumeCode(input.data.email,input.data.code,'reset')){
    res.status(400).json({error:'Check your code and password. Codes expire after 10 minutes.'});return;
  }
  try {
    const {email,password}=input.data;
    const passwordHash = await bcrypt.hash(password,12);
    await prisma.user.updateMany({where:{email},data:{passwordHash,sessionVersion:{increment:1}}});
    res.sendStatus(204);
  }catch(e){next(e);}
});

authRouter.patch('/profile',authenticateToken,async(req:AuthenticatedRequest,res,next)=>{
  const input=z.object({name:z.string().trim().min(1).max(100),current:z.string(),password:passwordSchema.optional()}).strict().safeParse(req.body);
  if(!input.success){res.status(400).json({error:'Check the name and password requirements.'});return;}
  try{
    const user=await prisma.user.findUniqueOrThrow({where:{id:req.userId}});
    if (!await bcrypt.compare(input.data.current,user.passwordHash)) {res.status(400).json({error:'Check your current password.'});return;}
    const {name,password}=input.data;
    const data=password?{name,passwordHash:await bcrypt.hash(password,12),sessionVersion:{increment:1}}:{name};
    await prisma.user.update({where:{id:user.id,sessionVersion:user.sessionVersion},data});
    res.sendStatus(204);
  }catch(e){next(e);}
});
