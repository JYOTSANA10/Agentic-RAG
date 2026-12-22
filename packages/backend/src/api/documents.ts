import { Router } from 'express';
import { authenticateToken, requireAdmin, type AuthenticatedRequest } from './middleware/auth';
import { prisma } from '../services/prisma';
import { checkVectors } from '../services/pinecone';
import { demo, guides, namespace } from '../services/demo';
import { hashContent, ingestText, removeDocument, retry } from '../services/ingestion';

export const documentsRouter = Router();
documentsRouter.use(authenticateToken);
documentsRouter.get('/:id/preview', async (req, res, next) => {
  try {
    const doc = await prisma.document.findFirst({ where:{id:req.params.id,namespace,status:'ready'},select:{text:true,originalName:true} });
    if (!doc?.text) {res.sendStatus(404);return;}
    res.json(doc);
  } catch (e) {next(e);}
});
documentsRouter.use(requireAdmin);
documentsRouter.get('/', async (_req, res, next) => {
  try {
    const docs = await prisma.document.findMany({orderBy:{createdAt:'desc'},select:{
      id:true,namespace:true,originalName:true,chunkCount:true,uploadedBy:true,status:true,
      error:true,modified:true,sizeBytes:true,createdAt:true,
    }});
    const owners = await prisma.user.findMany({where:{id:{in:docs.map(d=>d.uploadedBy)}},select:{id:true,name:true}});
    res.json({demo,documents:docs.map(d=>({...d,owner:owners.find(u=>u.id===d.uploadedBy)?.name,
      status:d.namespace===namespace ? d.status : 'namespace_mismatch'}))});
  } catch (e) {next(e);}
});
documentsRouter.post('/sample', async (req:AuthenticatedRequest,res,next) => {
  if (!demo) {res.sendStatus(403);return;}
  try {
    for (const g of guides) {
      const found = await prisma.document.findUnique({where:{contentHash:hashContent(g.text)}});
      if (!found) await ingestText(g.text,g.name,req.userId!,Buffer.byteLength(g.text));
      else if (found.status==='failed') await retry(found);
    }
    res.sendStatus(204);
  } catch(e) {next(e);}
});
documentsRouter.post('/:id/:action',async (req,res,next)=>{
  try {
    const doc = await prisma.document.findFirst({where:{id:req.params.id,namespace}});
    if (!doc) {res.sendStatus(404);return;}
    if (req.params.action==='check') {
      const matches = await checkVectors(doc);
      res.json({matches}); return;
    }
    if (req.params.action!=='retry') {res.sendStatus(400);return;}
    await retry(doc);
    res.sendStatus(204);
  } catch(e) {next(e);}
});
documentsRouter.delete('/:id',async (req,res,next)=>{
  try {
    const doc = await prisma.document.findFirst({where:{id:req.params.id,namespace}});
    if (!doc) {res.sendStatus(404);return;}
    await removeDocument(doc);
    res.sendStatus(204);
  } catch(e) {next(e);}
});
