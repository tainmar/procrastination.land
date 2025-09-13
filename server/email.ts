import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function sendSuggestionEmail(url: string, submitterEmail?: string) {
  if (!resend) {
    console.log('Email sending skipped - RESEND_API_KEY not configured');
    return false;
  }

  try {
    await resend.emails.send({
      from: 'ProcrastiNation <notifications@procrastination.land>',
      to: 'martin.gross.89@gmail.com',
      subject: '🎉 New Website Suggestion!',
      html: `
        <h2>New Website Suggestion</h2>
        <p>Someone just suggested a new website for ProcrastiNation!</p>
        <p><strong>URL:</strong> ${url}</p>
        ${submitterEmail ? `<p><strong>Submitter Email:</strong> ${submitterEmail}</p>` : ''}
        <p>Review this suggestion in your <a href="https://procrastination.land/admin">admin dashboard</a>.</p>
      `,
    });
    return true;
  } catch (error) {
    console.error('Email error:', error);
    return false;
  }
}

export async function sendAdminNotificationEmail(adminEmails: string[]) {
  if (!resend) {
    console.log('Email sending skipped - RESEND_API_KEY not configured');
    return false;
  }

  try {
    await resend.emails.send({
      from: 'ProcrastiNation <notifications@procrastination.land>',
      to: adminEmails,
      subject: '⚠️ Not Enough Websites for Tomorrow\'s Newsletter',
      html: `
        <h2>Newsletter Alert</h2>
        <p>Hey there! 👋</p>
        <p>We're running low on unpublished websites for tomorrow's newsletter. We need at least 2 unpublished websites to send out our weekly dose of procrastination, but we don't have enough right now.</p>
        <p>Could you hop into the <a href="https://procrastination.land/admin" style="color: #2563eb; text-decoration: none;">admin dashboard</a> and add some fresh websites? Your procrastinators are counting on you! 😈</p>
        <p>Thanks for keeping the procrastination flowing!</p>
        <p>— The ProcrastiNation Bot 🤖</p>
      `,
    });
    return true;
  } catch (error) {
    console.error('Admin notification email error:', error);
    return false;
  }
}

export async function sendNewsletterEmail(subscriberEmails: Array<{email: string, unsubscribeToken: string}>, websites: Array<{url: string, title: string, description: string, timeEstimate: number}>) {
  if (!resend) {
    console.log('Email sending skipped - RESEND_API_KEY not configured');
    return false;
  }

  const results = [];
  
  for (const subscriber of subscriberEmails) {
    try {
      const { data, error } = await resend.emails.send({
        from: 'ProcrastiNation <newsletter@procrastination.land>',
        to: subscriber.email,
        subject: '🎯 Your Weekly Dose of Prime Procrastination',
        html: `
          <div style="max-width: 600px; margin: 0 auto; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333;">
            <h1 style="color: #2563eb; text-align: center; margin-bottom: 30px;">🎯 ProcrastiNation Weekly</h1>
            
            <p style="font-size: 16px; margin-bottom: 20px;">Hey there, fellow procrastinator! 👋</p>
            
            <p style="margin-bottom: 25px;">Ready for another week of premium time-wasting? We've handpicked 2 absolutely irresistible websites that are guaranteed to derail your productivity. You're welcome! 😉</p>
            
            ${websites.slice(0, 2).map((site, index) => `
              <div style="background: #f8fafc; border-radius: 8px; padding: 20px; margin-bottom: 20px; border-left: 4px solid #2563eb;">
                <h3 style="margin: 0 0 10px 0; color: #1e40af;">${index + 1}. ${site.title}</h3>
                <p style="margin: 0 0 10px 0; color: #64748b;">${site.description}</p>
                <p style="margin: 0 0 15px 0; font-size: 14px; color: #94a3b8;">⏱️ Time to waste: ~${site.timeEstimate} minutes</p>
                <a href="${site.url}" style="display: inline-block; background: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: 500;">Start Procrastinating →</a>
              </div>
            `).join('')}
            
            <div style="text-align: center; margin: 30px 0; padding: 20px; background: #fef3c7; border-radius: 8px;">
              <p style="margin: 0; font-size: 14px; color: #92400e;">💡 <strong>Pro tip:</strong> These websites pair perfectly with that important task you've been avoiding!</p>
            </div>
            
            <p style="margin-bottom: 20px;">Got a website that's criminally good at wasting time? <a href="https://procrastination.land" style="color: #2563eb;">Suggest it here</a> and help your fellow procrastinators!</p>
            
            <p style="margin-bottom: 30px;">Happy procrastinating! 🎉</p>
            
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 30px 0;">
            
            <div style="text-align: center; color: #64748b; font-size: 12px;">
              <p>You're receiving this because you signed up for ProcrastiNation updates.</p>
              <p><a href="https://procrastination.land/unsubscribe/${subscriber.unsubscribeToken}" style="color: #64748b;">Unsubscribe</a> | <a href="https://procrastination.land" style="color: #64748b;">Visit ProcrastiNation</a></p>
            </div>
          </div>
        `,
      });
      
      if (error) {
        console.error(`Failed to send newsletter to ${subscriber.email}:`, error);
        results.push({ email: subscriber.email, success: false, error: error.message ?? String(error) });
      } else {
        results.push({ email: subscriber.email, success: true, id: data?.id });
        console.log(`Newsletter sent successfully to ${subscriber.email} (ID: ${data?.id})`);
      }
    } catch (error) {
      console.error(`Unexpected error sending newsletter to ${subscriber.email}:`, error);
      results.push({ email: subscriber.email, success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  return results;
}
