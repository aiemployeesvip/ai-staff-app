// Messenger log in: everything to SET UP the chat apps -- which inbox page each app opens (its URL),
// forwarding new messages to your phone, locked numbers, and signing in. Reading/answering lives on "Messages".
import MessagesInbox from './MessagesInbox.jsx';
import ChatSignins from './ChatSignins.jsx';
import SiteTabs from '../components/SiteTabs.jsx';

const URL_APPS = ['igdm', 'messenger', 'xdm', 'tiktokdm', 'linkedindm', 'whatsapp', 'telegram', 'discord', 'slack', 'teams', 'googlechat'];
const NAMES = { igdm: 'Instagram DMs', messenger: 'Facebook Messenger', xdm: 'X Messages', tiktokdm: 'TikTok Messages', linkedindm: 'LinkedIn Messages' };
const DEFAULTS = {
  igdm: 'https://www.instagram.com/direct/inbox/',
  messenger: 'https://www.facebook.com/messages/',
  xdm: 'https://x.com/i/chat',
  tiktokdm: 'https://www.tiktok.com/messages',
  linkedindm: 'https://www.linkedin.com/messaging/',
};
const SIGNIN_SITES = ['instagram', 'facebook', 'x', 'tiktok', 'linkedin', 'whatsapp', 'telegram', 'discord', 'slack', 'teams', 'googlechat'];

export default function MessengerLogin() {
  return (
    <>
      <ChatSignins sites={URL_APPS} names={NAMES} placeholders={DEFAULTS} urlsOnly title="Inbox URL for each app" />
      <MessagesInbox />
      <SiteTabs only={SIGNIN_SITES} intro="Sign in to each once in the posting browser (WhatsApp and Telegram use a QR code). Facebook Messenger, Instagram DMs, X, TikTok and LinkedIn messages use those same sign-ins." />
    </>
  );
}
