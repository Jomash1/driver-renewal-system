// testMpesa.js (create this file in your backend directory)

// This line loads environment variables from your .env file
// Ensure the path is correct relative to where you run the script.
// If testMpesa.js is directly in 'backend', and .env is also in 'backend', this is correct.
require('dotenv').config({ path: './.env' }); 

// Adjust this path if your mpesaService.js is in a different location relative to testMpesa.js
// This will directly import the *instance* of MpesaService that your mpesaService.js exports.
const mpesaService = require('./services/mpesaService'); 

async function testAccessToken() {
    console.log('Attempting to get M-Pesa Access Token...');
    // No 'new' keyword here, as mpesaService is already an instance
    
    // Log the configuration values that your MpesaService is actually using
    console.log('--- M-Pesa Service Configuration ---');
    console.log(`  Environment: ${mpesaService.environment}`);
    console.log(`  Base URL: ${mpesaService.baseUrl}`);
    // Only show first few characters of sensitive keys for security in logs
    console.log(`  Consumer Key (first 5 chars): ${mpesaService.consumerKey ? mpesaService.consumerKey.substring(0, 5) + '...' : 'NOT SET'}`);
    console.log(`  Consumer Secret (first 5 chars): ${mpesaService.consumerSecret ? mpesaService.consumerSecret.substring(0, 5) + '...' : 'NOT SET'}`);
    console.log(`  Business Short Code: ${mpesaService.businessShortCode || 'NOT SET'}`);
    console.log(`  Passkey (first 5 chars): ${mpesaService.passkey ? mpesaService.passkey.substring(0, 5) + '...' : 'NOT SET'}`);
    console.log(`  Callback URL: ${mpesaService.callbackUrl || 'NOT SET'}`);
    console.log(`  Is Configured: ${mpesaService.isConfigured}`);
    console.log('------------------------------------');


    const tokenResult = await mpesaService.getAccessToken(); // Call the function on the instance

    if (tokenResult.success) {
        console.log('✅ Access Token obtained successfully!');
        console.log('Token:', tokenResult.token);
        console.log('Expires In:', tokenResult.expiresIn);
    } else {
        console.error('❌ Failed to get Access Token.');
        console.error('Error:', tokenResult.error);
        console.error('Error Code:', tokenResult.errorCode);
        console.error('Status Code:', tokenResult.statusCode);
    }
}

// Run the test function
testAccessToken();
