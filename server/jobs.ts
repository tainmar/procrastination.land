import cron from 'node-cron';
import { storage } from './storage';
import { sendAdminNotificationEmail, sendNewsletterEmail } from './email';

// Thursday at 11:59 AM CEST (9:59 AM UTC)
export function scheduleThursdayCheck() {
  cron.schedule('59 9 * * 4', async () => {
    console.log('Running Thursday newsletter check...');
    
    try {
      // Check if there are at least 2 unpublished websites
      const unpublishedCount = await storage.getUnpublishedWebsitesCount();
      
      if (unpublishedCount < 2) {
        console.log(`Only ${unpublishedCount} unpublished websites found, sending admin notification`);
        
        // Get all admin users
        const adminUsers = await storage.getAdminUsers();
        const adminEmails = adminUsers.map(user => user.username); // Assuming username is email
        
        if (adminEmails.length > 0) {
          const success = await sendAdminNotificationEmail(adminEmails);
          if (success) {
            console.log('Admin notification email sent successfully');
          } else {
            console.error('Failed to send admin notification email');
          }
        } else {
          console.log('No admin users found to notify');
        }
      } else {
        console.log(`Found ${unpublishedCount} unpublished websites, newsletter can be sent tomorrow`);
      }
    } catch (error) {
      console.error('Error in Thursday check job:', error);
    }
  }, {
    timezone: "Europe/Paris" // CEST timezone
  });
  
  console.log('Thursday newsletter check job scheduled for 11:59 AM CEST');
}

// Friday at 11:59 AM CEST (9:59 AM UTC)
export function scheduleFridayNewsletter() {
  cron.schedule('59 9 * * 5', async () => {
    console.log('Running Friday newsletter job...');
    
    try {
      // 1. Get 2 random unpublished websites
      const unpublishedWebsites = await storage.getRandomUnpublishedWebsites(2);
      
      if (unpublishedWebsites.length < 2) {
        console.error('Not enough unpublished websites to send newsletter');
        return;
      }
      
      console.log(`Found ${unpublishedWebsites.length} websites to publish:`, unpublishedWebsites.map(w => w.title));
      
      // 2. Publish the websites by setting publishedAt
      for (const website of unpublishedWebsites) {
        await storage.updateWebsite(website.id, {
          publishedAt: new Date()
        });
      }
      
      console.log('Websites published successfully');
      
      // 3. Get all subscribed contacts
      const subscribedContacts = await storage.getSubscribedContacts();
      
      if (subscribedContacts.length === 0) {
        console.log('No subscribed contacts found, skipping newsletter');
        return;
      }
      
      console.log(`Sending newsletter to ${subscribedContacts.length} subscribers`);
      
      // 4. Send newsletter emails
      const emailData = subscribedContacts.map(contact => ({
        email: contact.email,
        unsubscribeToken: contact.unsubscribeToken
      }));
      
      const websiteData = unpublishedWebsites.map(website => ({
        url: website.url,
        title: website.title,
        description: website.description,
        timeEstimate: website.timeEstimate
      }));
      
      const results = await sendNewsletterEmail(emailData, websiteData);
      
      if (Array.isArray(results)) {
        const successCount = results.filter((r: any) => r.success).length;
        const failureCount = results.filter((r: any) => !r.success).length;
        
        console.log(`Newsletter sent: ${successCount} successful, ${failureCount} failed`);
        
        if (failureCount > 0) {
          console.error('Failed to send newsletter to some subscribers:', results.filter((r: any) => !r.success));
        }
      } else {
        console.error('Failed to send newsletter emails');
      }
      
    } catch (error) {
      console.error('Error in Friday newsletter job:', error);
    }
  }, {
    timezone: "Europe/Paris" // CEST timezone
  });
  
  console.log('Friday newsletter job scheduled for 11:59 AM CEST');
}

// Start all scheduled jobs
export function startScheduledJobs() {
  console.log('Starting scheduled jobs...');
  scheduleThursdayCheck();
  scheduleFridayNewsletter();
  console.log('All scheduled jobs started');
}