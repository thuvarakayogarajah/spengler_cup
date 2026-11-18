import { useState, type ReactNode } from "react";
import FanQuestLayout from "../../components/FanQuestLayout";
import QuestFooter from "../../components/QuestFooter";
import { readFanProfile } from "../../lib/fanProfile";
import "./PrivacyPage.css";

/*
 * Privacy notice for Hitsch Fan Quest.
 *
 * DRAFT: written from what the code does (backend/app, frontend/src) as of the date below.
 * Before going live, fill in the TODO values in OPERATOR and HOSTING_REGION, decide the minimum
 * age, and have the text checked by someone qualified. Update it whenever a new service or a new
 * kind of data is added (e.g. a change to the chat in backend/app/apertus_chat.py).
 */
const LAST_UPDATED = "11 November 2026";
const OPERATOR = {
  name: "[TODO: name of the person or organisation running Fan Quest]",
  address: "[TODO: postal address]",
  email: "[TODO: privacy contact email]",
};
const HOSTING_REGION = "[TODO: region set for the service and database on Render]";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="pv-section" aria-labelledby={id}>
    <h2 id={id}>{title}</h2>
    {children}
  </section>;
}

export default function PrivacyPage() {
  const [profile] = useState(readFanProfile);
  return <FanQuestLayout profile={profile} pageId="privacy">
    <div className="fanquest-body pv">
      <header className="pv-head">
        <h1 className="display quest-page-title">Privacy notice</h1>
        <p className="pv-updated">Last updated: {LAST_UPDATED}</p>
        <p className="pv-lead">This notice explains what data Hitsch Fan Quest collects when you use it, why, who else receives it and what rights you have. It applies to the Fan Quest website and app.</p>
      </header>

      <aside className="pv-summary" aria-label="In short">
        <h2>In short</h2>
        <ul>
          <li>We only ask for what you need to play: an email address, a password, a nickname, your team and your knowledge level.</li>
          <li>Your password is never stored, only a one-way scrambled version of it (a hash), kept by our login provider Supabase.</li>
          <li>Your nickname, team and points can appear on leaderboards that other fans see.</li>
          <li>If you chat with Hitsch, your messages are sent to an AI service to write the answer. We don't store your chat on our servers.</li>
          <li>We don't sell your data and don't use advertising or tracking tools.</li>
        </ul>
      </aside>

      <Section id="pv-who" title="1. Who is responsible">
        <p>Responsible for your data (the "controller") is:</p>
        <address className="pv-address">{OPERATOR.name}<br />{OPERATOR.address}<br /><a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a></address>
        <p>Write to this address with any question about your data or to use your rights (see section 8).</p>
      </Section>

      <Section id="pv-what" title="2. What we collect and why">
        <h3>Your account</h3>
        <ul>
          <li><strong>Email address and password</strong>, to create your account and log you in. Our login provider Supabase stores the password only as a hash; we never see it.</li>
          <li><strong>Nickname, team and knowledge level</strong> (beginner or expert), to personalise the app and to count your points for your team.</li>
          <li><strong>Email verification:</strong> Supabase sends you a one-time link. Your account can play once you have clicked it.</li>
          <li><strong>Sign in with Google</strong> (optional): Google tells Supabase your email address, whether it is verified, your name and a Google account ID. We store the email address and Supabase's account ID to recognise you next time.</li>
        </ul>

        <h3>Playing</h3>
        <ul>
          <li><strong>Your answers and predictions</strong> in the challenges, and the points they earn, to score them and build the rankings.</li>
          <li><strong>Leaderboards:</strong> teams are ranked by average points. Top fans of a team can be shown with their <strong>nickname</strong>. Choose a nickname that doesn't reveal your real name if you prefer.</li>
          <li><strong>Playing as a guest:</strong> without an account, we give your browser a random guest code so your nickname, team and answers stay together. It isn't linked to an email address.</li>
        </ul>

        <h3>Staying logged in</h3>
        <ul>
          <li>When you log in, we set one <strong>cookie</strong> ("session_token"). It contains a random code that keeps you logged in for up to <strong>7 days</strong>, or until you log out. We store only a hash of that code. It is technically necessary, so we don't ask for consent.</li>
        </ul>

        <h3>Chat with Hitsch</h3>
        <ul>
          <li>The chat is only available when you are logged in. When you send a message, we pass <strong>your message, the earlier messages of the same conversation, your team and your knowledge level</strong> to an AI service, which writes Hitsch's answer (see section 3). Your nickname and email address are not passed on.</li>
          <li>We don't store your chat messages on our servers. To prevent misuse, we briefly count how many messages each account sends per hour, without their content.</li>
          <li><strong>Please don't enter personal details</strong> in the chat, such as your full name, address, phone number or health information. Answers are written by an AI and can be wrong.</li>
        </ul>

        <h3>When you visit the site</h3>
        <ul>
          <li>Like every website, our hosting provider receives technical data with each request: your IP address, the time, the page requested and your browser type. These logs are needed to run and protect the service.</li>
        </ul>
      </Section>

      <Section id="pv-others" title="3. Who else receives data">
        <p>We use these service providers. They process data only to provide their service to us.</p>
        <div className="pv-table-wrap">
          <table className="pv-table">
            <thead><tr><th scope="col">Provider</th><th scope="col">What for</th><th scope="col">Data</th></tr></thead>
            <tbody>
              <tr><th scope="row">Render (Render Services, Inc., USA)</th><td>Hosting the app and its database ({HOSTING_REGION})</td><td>All data described in section 2, server logs</td></tr>
              <tr><th scope="row">Supabase (Supabase, Inc., USA)</th><td>Accounts and login, sending the confirmation email</td><td>Email address, password hash, name and account ID from Google, login times, IP address</td></tr>
              <tr><th scope="row">Google (Google Ireland Ltd. / Google LLC)</th><td>"Sign in with Google" (only if you use it)</td><td>See section 2</td></tr>
              <tr><th scope="row">Hugging Face (Hugging Face, Inc., USA) and Public AI</th><td>Writing Hitsch's chat answers with the Swiss open model Apertus</td><td>Chat messages, team, knowledge level</td></tr>
              <tr><th scope="row">Google Fonts</th><td>Loading the fonts of the site</td><td>IP address, browser type</td></tr>
              <tr><th scope="row">YouTube (privacy-enhanced mode, Google)</th><td>The background film and trailer on the welcome page</td><td>IP address, browser type; YouTube's own data if you play the trailer</td></tr>
            </tbody>
          </table>
        </div>
        <p>Some of these providers are located in the USA or may process data there. Where Swiss or EU law requires it, the transfer is protected by appropriate safeguards, such as the Swiss–US and EU–US Data Privacy Frameworks or standard contractual clauses. Each provider's own privacy policy also applies.</p>
        <p>We don't sell your data and don't share it with anyone for advertising.</p>
      </Section>

      <Section id="pv-storage" title="4. What stays in your browser">
        <p>To remember your choices, the app saves a few items in your browser's local storage. They stay on your device and are not cookies. They include your nickname, team, level and avatar, whether you finished onboarding, which notifications you have read, your guest code, and a few demo settings. All of them start with <code>hitsch-fan-quest.</code> While you sign in, Supabase's login library also briefly keeps a sign-in token (starting with <code>sb-</code>), which is removed as soon as you are logged in. You can delete them at any time in your browser's settings (site data).</p>
      </Section>

      <Section id="pv-basis" title="5. Legal basis">
        <p>We process your data in line with the Swiss Federal Act on Data Protection (FADP) and, for fans in the EU, the General Data Protection Regulation (GDPR):</p>
        <ul>
          <li><strong>To provide the service you asked for</strong> (account, playing, scoring, rankings, chat): Art. 6(1)(b) GDPR.</li>
          <li><strong>Our legitimate interest</strong> in running a secure, working service (server logs, protection against misuse, loading fonts and the welcome film): Art. 6(1)(f) GDPR.</li>
          <li><strong>Your choice</strong> to use optional features such as "Sign in with Google" or the chat. You can stop using them at any time.</li>
        </ul>
      </Section>

      <Section id="pv-keep" title="6. How long we keep data">
        <ul>
          <li><strong>Account, answers and points:</strong> as long as your account exists. When you ask us to delete your account, we delete it and its data.</li>
          <li><strong>Login sessions:</strong> up to 7 days, or until you log out.</li>
          <li><strong>Confirmation links:</strong> valid for the time set at Supabase, and only until used.</li>
          <li><strong>Chat messages:</strong> not stored by us. The AI providers handle them under their own policies.</li>
          <li><strong>Server logs:</strong> for the period set by our hosting provider.</li>
        </ul>
      </Section>

      <Section id="pv-security" title="7. Security">
        <p>The connection to the site is encrypted (HTTPS). Passwords and login sessions are stored only as hashes. Requests from other websites are blocked, and login, confirmation emails and the chat are protected against misuse with limits.</p>
      </Section>

      <Section id="pv-rights" title="8. Your rights">
        <p>You can ask us at any time to:</p>
        <ul>
          <li>tell you what data we hold about you and give you a copy;</li>
          <li>correct wrong data (you can change your nickname, team and level yourself in your profile);</li>
          <li>delete your account and data;</li>
          <li>restrict or object to processing, and receive your data in a common format.</li>
        </ul>
        <p>Write to <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>. To protect your account, we may ask you to confirm the request from the email address of your account.</p>
        <p>You can also complain to a data protection authority: in Switzerland the Federal Data Protection and Information Commissioner (FDPIC, <a href="https://www.edoeb.admin.ch" target="_blank" rel="noreferrer">edoeb.admin.ch</a>), in the EU the authority of your country.</p>
      </Section>

      <Section id="pv-children" title="9. Children">
        <p>[TODO: decide the minimum age, e.g. "Fan Quest is meant for fans aged 16 and over. Younger fans need a parent's permission to create an account."]</p>
      </Section>

      <Section id="pv-changes" title="10. Changes">
        <p>If we change how we use data, we update this notice and the date at the top. For important changes, we will tell you in the app.</p>
      </Section>

      <QuestFooter />
    </div>
  </FanQuestLayout>;
}
