import { Resend } from 'resend';

if (!process.env.RESEND_API_KEY) {
  throw new Error("RESEND_API_KEY environment variable must be set");
}

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendSuggestionEmail(url: string, submitterEmail?: string) {
  try {
    await resend.emails.send({
      from: 'ProcrastiNation <notifications@procrastination.com>',
      to: 'martin.gross.89@gmail.com',
      subject: '🎉 New Website Suggestion!',
      html: `
        <h2>New Website Suggestion</h2>
        <p>Someone just suggested a new website for ProcrastiNation!</p>
        <p><strong>URL:</strong> ${url}</p>
        ${submitterEmail ? `<p><strong>Submitter Email:</strong> ${submitterEmail}</p>` : ''}
        <p>Review this suggestion in your <a href="https://procrastination.com/admin">admin dashboard</a>.</p>
      `,
    });
    return true;
  } catch (error) {
    console.error('Email error:', error);
    return false;
  }
}
