import { storage } from './storage';
import { sendAdminNotificationEmail, sendNewsletterEmail } from './email';

// Test function to verify Thursday check works
export async function testThursdayCheck() {
  console.log('=== TESTING THURSDAY CHECK ===');
  
  try {
    const unpublishedCount = await storage.getUnpublishedWebsitesCount();
    console.log(`Unpublished websites count: ${unpublishedCount}`);
    
    if (unpublishedCount < 2) {
      console.log('Would send admin notification');
      
      const adminUsers = await storage.getAdminUsers();
      console.log(`Admin users found: ${adminUsers.length}`);
      console.log('Admin emails:', adminUsers.map(u => u.username));
      
      // Uncomment to actually send test email:
      // const success = await sendAdminNotificationEmail(adminUsers.map(u => u.username));
      // console.log('Email sent:', success);
    } else {
      console.log('Enough websites available, no notification needed');
    }
  } catch (error) {
    console.error('Test error:', error);
  }
}

// Test function to verify Friday newsletter works
export async function testFridayNewsletter() {
  console.log('=== TESTING FRIDAY NEWSLETTER ===');
  
  try {
    const unpublishedWebsites = await storage.getRandomUnpublishedWebsites(2);
    console.log(`Found ${unpublishedWebsites.length} unpublished websites:`);
    unpublishedWebsites.forEach(w => console.log(`- ${w.title} (${w.url})`));
    
    const subscribedContacts = await storage.getSubscribedContacts();
    console.log(`Found ${subscribedContacts.length} subscribed contacts`);
    
    if (unpublishedWebsites.length >= 2 && subscribedContacts.length > 0) {
      console.log('✅ All requirements met for newsletter');
      
      // Show what the email data would look like
      const emailData = subscribedContacts.slice(0, 2).map(contact => ({
        email: contact.email,
        unsubscribeToken: contact.unsubscribeToken
      }));
      
      const websiteData = unpublishedWebsites.slice(0, 2).map(website => ({
        url: website.url,
        title: website.title,
        description: website.description,
        timeEstimate: website.timeEstimate
      }));
      
      console.log('Would send newsletter to:', emailData);
      console.log('With websites:', websiteData);
      
      // Uncomment to actually send test newsletter:
      // const results = await sendNewsletterEmail(emailData, websiteData);
      // console.log('Newsletter results:', results);
    } else {
      console.log('❌ Requirements not met for newsletter');
    }
  } catch (error) {
    console.error('Test error:', error);
  }
}

// Check current cron job status
export function checkCronStatus() {
  console.log('=== CRON JOB STATUS ===');
  console.log('Thursday job: Scheduled for 11:59 AM CEST every Thursday');
  console.log('Friday job: Scheduled for 11:59 AM CEST every Friday');
  console.log('Current time:', new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
  
  // Calculate next Friday
  const now = new Date();
  const nextFriday = new Date(now);
  nextFriday.setDate(now.getDate() + (5 - now.getDay() + 7) % 7);
  nextFriday.setHours(11, 59, 0, 0);
  
  console.log('Next Friday 11:59 AM CEST:', nextFriday.toLocaleString('en-US', { timeZone: 'Europe/Paris' }));
}