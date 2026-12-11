const nodemailer = require('nodemailer');

const combinations = [
    { user: 'saikowshikr18@gmail.com', pass: 'rqvpesdblrvyhpww' },
    { user: 'saikowshikr18@gmail.com', pass: 'rqvp esdb lrvy hpww' },
    { user: 'saikowshikr18email@gmail.com', pass: 'rqvpesdblrvyhpww' },
    { user: 'saikowshikr18email@gmail.com', pass: 'rqvp esdb lrvy hpww' }
];

async function run() {
    for (const combo of combinations) {
        console.log(`Testing SMTP with user: ${combo.user} and pass: ${combo.pass}...`);
        const transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 465,
            secure: true,
            auth: {
                user: combo.user,
                pass: combo.pass
            }
        });

        try {
            await transporter.verify();
            console.log(`\n>>> SUCCESS! Working combination:`);
            console.log(`User: ${combo.user}`);
            console.log(`Pass: ${combo.pass}`);
            
            // Send test email
            const info = await transporter.sendMail({
                from: combo.user,
                to: combo.user,
                subject: 'SignVision AI SMTP Validation',
                text: 'SMTP credentials verified successfully!'
            });
            console.log("Test email sent successfully:", info.messageId);
            
            // Write these working credentials back to .env!
            return { user: combo.user, pass: combo.pass };
        } catch (e) {
            console.log(`Failed for user: ${combo.user}. Error: ${e.message}`);
        }
    }
    throw new Error("All credential combinations failed.");
}

run().then((working) => {
    // Update .env file with the working credentials
    const fs = require('fs');
    const path = require('path');
    const envPath = path.join(__dirname, '../.env');
    let envContent = fs.readFileSync(envPath, 'utf-8');
    
    // Replace placeholders with working values
    envContent = envContent.replace(/SMTP_USER=.*/, `SMTP_USER=${working.user}`);
    envContent = envContent.replace(/SMTP_PASS=.*/, `SMTP_PASS=${working.pass}`);
    envContent = envContent.replace(/SMTP_FROM=.*/, `SMTP_FROM=${working.user}`);
    
    fs.writeFileSync(envPath, envContent, 'utf-8');
    console.log("Updated .env file with verified credentials.");
    process.exit(0);
}).catch(err => {
    console.error(err.message);
    process.exit(1);
});
