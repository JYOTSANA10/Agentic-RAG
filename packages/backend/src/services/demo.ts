// Explicitly enabled on a separate SQLite file, never on a private workspace.
export const demo = process.env.SENTINEL_DEMO === 'true';
if (demo && !/[/\\]demo-[\w-]+\.db$/.test(process.env.SENTINEL_DB_URL || '')) {
  throw Error('Demo mode requires a separate demo-*.db file');
}
export const namespace = demo ? 'sentinel-demo-local' : process.env.PINECONE_NAMESPACE || 'company-it-kb';

export const guides = [
  ['Employee handbook', 'People and tools', 'Employees use the HR portal for leave and Sentinel for IT help. New hires receive a managed laptop and their manager assigns a mentor. For a disputed policy contact People Operations.'],
  ['Annual and sick leave', 'Annual allowance and carry-forward', 'Employees receive 18 earned leave days annually and 8 sick leave days annually. A maximum of 5 unused earned leave days can be carried forward to the next year. Sick leave cannot be carried forward. Request leave in the HR portal before planned absences.'],
  ['VPN setup', 'Connecting from home', 'On Windows or macOS open Cisco AnyConnect, choose Northstar VPN, sign in with company SSO and approve your own Duo prompt. A closed padlock confirms connection. If these checks fail, send IT the error message.\nStep: Check your internet connection by opening a public website.\nStep: Confirm Northstar VPN is selected in AnyConnect.\nStep: Reopen AnyConnect and sign in again.'],
  ['Password recovery', 'Resetting a forgotten password', 'To reset a password, open Sign in, select Forgot password, enter your verified work email and request a reset code. Enter the six-digit code within 10 minutes and choose a new password with at least 8 characters. If the email is inaccessible contact IT. Never share a code.'],
  ['MFA and security', 'Account protection', 'Multi-factor authentication (MFA) is mandatory for all employees using company SSO. Approve only prompts you initiate. Report unknown prompts immediately. If you lose your phone, contact IT for identity verification and MFA re-enrollment.'],
  ['Wi-Fi troubleshooting', 'Laptop cannot connect to Wi-Fi', 'For laptop wireless connection problems, use these checks before opening an IT ticket. Do not reset network profiles.\nStep: Check that Wi-Fi is enabled and airplane mode is off.\nStep: Confirm you selected Northstar Staff in network settings.\nStep: Try another approved wireless network and note any error.'],
  ['Remote working', 'Home office', 'Employees may work remotely two days per week with written manager approval. Use a managed laptop and the company VPN to access internal services. Never share credentials or work on a public computer.'],
  ['Software requests', 'Requesting installation', 'Open an IT ticket with the application name, license, business need and manager approval. IT reviews the request and installs approved software. Do not bypass device controls.'],
  ['Hardware replacement', 'Damage or loss', 'If a company laptop is lost, report it immediately to IT and Security with the asset tag if known and the last known location. IT coordinates containment and replacement. For a damaged laptop open a support request describing the fault.'],
  ['Employee onboarding', 'First day', 'Complete HR portal enrollment, collect your laptop from IT, activate SSO and register Duo with the service desk. Your manager requests team access and introduces your mentor.'],
  ['IT escalation', 'Unresolved issues', 'Use Review IT ticket to check the issue, exact error, device and steps attempted. Submit once and keep the incident reference. Check My Support Tickets for updates. Reopen an unresolved incident with a comment.'],
  ['Meeting audio', 'Silent headset', 'If you cannot hear a meeting or your headset is silent, run these checks. Contact IT if sound does not return.\nStep: Confirm the headset is connected.\nStep: Select the headset as the meeting speaker.\nStep: Play a test sound at low volume.'],
].map(([title, section, body]) => ({
  name: title + '.md', text: '# Northstar • fictional demo company • ' + title + '\n## ' + section + '\n' + body,
}));
