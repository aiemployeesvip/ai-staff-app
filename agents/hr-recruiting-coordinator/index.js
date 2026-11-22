// HR & Recruiting Coordinator: one folder per hiring site, plus core recruiting tools.
import core from './core/index.js';
import careers from './careers-page/index.js';
import googleJobs from './google-jobs/index.js';
import indeed from './indeed/index.js';
import craigslist from './craigslist/index.js';
import linkedinJobs from './linkedin-jobs/index.js';
import ziprecruiter from './ziprecruiter/index.js';
import glassdoor from './glassdoor/index.js';
import fbgroups from './facebook-groups/index.js';
import ats from './hiring-software/index.js';

export default {
  id: 'hr-recruiting',
  name: 'HR & Recruiting Coordinator',
  rules: [
    'The AI never turns an applicant down. Only a person does.',
    'Only check the owner’s written must-haves, always with quoted evidence. "Unclear" goes to a person.',
    'Never consider or guess protected characteristics (age, gender, race, religion, disability, and so on).',
    'Tell applicants an AI assistant helps review applications when the owner has that setting on.',
    'Never sponsor or promote a job (spends money) without the owner.',
  ],
  platforms: [core, careers, googleJobs, ats, indeed, craigslist, linkedinJobs, ziprecruiter, glassdoor, fbgroups],
};
