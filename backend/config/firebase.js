const admin = require('firebase-admin');
const path = require('path');

// Firebase collections
const COLLECTIONS = {
    USERS: 'users',
    LICENSES: 'licenses',
    PAYMENTS: 'payments',
    NOTIFICATIONS: 'notifications',
    SETTINGS: 'settings'
};

let db = null;
let isInitialized = false;

const initializeFirebase = () => {
    try {
        if (isInitialized) {
            console.log('✅ Firebase already initialized');
            return;
        }

        // Check if Firebase credentials are available
        const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
        const projectId = process.env.FIREBASE_PROJECT_ID;

        if (!serviceAccountPath && !projectId) {
            console.log('⚠️  Firebase credentials not configured. Using mock mode.');
            return;
        }

        let credential;
        
        if (serviceAccountPath) {
            // Use service account file
            const serviceAccountFullPath = path.resolve(__dirname, '..', serviceAccountPath);
            credential = admin.credential.cert(serviceAccountFullPath);
            console.log('🔑 Using Firebase service account file:', serviceAccountFullPath);
        } else {
            // Use environment variables
            const serviceAccount = {
                type: 'service_account',
                project_id: process.env.FIREBASE_PROJECT_ID,
                private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
                private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
                client_email: process.env.FIREBASE_CLIENT_EMAIL,
                client_id: process.env.FIREBASE_CLIENT_ID,
                auth_uri: 'https://accounts.google.com/o/oauth2/auth',
                token_uri: 'https://oauth2.googleapis.com/token',
                auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs'
            };
            
            credential = admin.credential.cert(serviceAccount);
            console.log('🔑 Using Firebase environment variables');
        }

        // Initialize Firebase Admin SDK
        admin.initializeApp({
            credential: credential,
            projectId: projectId
        });

        // Initialize Firestore
        db = admin.firestore();
        
        // Configure Firestore settings
        db.settings({
            timestampsInSnapshots: true
        });

        isInitialized = true;
        console.log('✅ Firebase initialized successfully with project:', projectId);
        
        // Test connection
        testFirebaseConnection();

    } catch (error) {
        console.error('❌ Firebase initialization failed:', error.message);
        console.log('⚠️  Continuing with mock mode. Some features may not work properly.');
        db = null;
        isInitialized = false;
    }
};

const testFirebaseConnection = async () => {
    try {
        if (!db) return;
        
        // Test by trying to read from a collection
        const testDoc = await db.collection('_test').limit(1).get();
        console.log('✅ Firebase connection test successful');
        
        // Create initial collections if they don't exist
        await initializeCollections();
        
    } catch (error) {
        console.error('❌ Firebase connection test failed:', error.message);
    }
};

const initializeCollections = async () => {
    try {
        if (!db) return;

        console.log('🔧 Initializing Firebase collections...');

        // Check if admin user exists, if not create one
        const adminQuery = await db.collection(COLLECTIONS.USERS)
            .where('role', '==', 'admin')
            .limit(1)
            .get();

        if (adminQuery.empty) {
            console.log('👤 Creating default admin user...');
            
            const bcrypt = require('bcrypt');
            const hashedPassword = await bcrypt.hash('admin123', 12);
            
            const adminUser = {
                name: 'System Administrator',
                email: 'admin@drivelicense.co.ke',
                phone: '+254712345678',
                idNumber: 'ADMIN001',
                role: 'admin',
                password: hashedPassword,
                isActive: true,
                emailVerified: true,
                createdAt: new Date(),
                updatedAt: new Date(),
                notificationPreferences: {
                    emailNotifications: true,
                    smsNotifications: true,
                    reminderFrequency: 'weekly'
                }
            };

            await db.collection(COLLECTIONS.USERS).add(adminUser);
            console.log('✅ Default admin user created: admin@drivelicense.co.ke / admin123');
        }

        // Initialize system settings if they don't exist
        const settingsQuery = await db.collection(COLLECTIONS.SETTINGS)
            .doc('system')
            .get();

        if (!settingsQuery.exists) {
            console.log('⚙️  Creating default system settings...');
            
            const defaultSettings = {
                systemName: 'Driver License Renewal System',
                renewalFee: 3000, // KSh 3,000
                currency: 'KES',
                reminderDays: [90, 30, 7, 1],
                emailEnabled: true,
                smsEnabled: true,
                mpesaEnabled: true,
                maintenanceMode: false,
                createdAt: new Date(),
                updatedAt: new Date()
            };

            await db.collection(COLLECTIONS.SETTINGS).doc('system').set(defaultSettings);
            console.log('✅ Default system settings created');
        }

        console.log('✅ Firebase collections initialized successfully');

    } catch (error) {
        console.error('❌ Failed to initialize collections:', error.message);
    }
};

const getFirestore = () => {
    return db;
};

const isFirebaseInitialized = () => {
    return isInitialized;
};

// Utility function to get a document by ID
const getDocumentById = async (collection, id) => {
    try {
        if (!db) return null;
        
        const doc = await db.collection(collection).doc(id).get();
        return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch (error) {
        console.error(`Error getting document ${id} from ${collection}:`, error);
        return null;
    }
};

// Utility function to create a document
const createDocument = async (collection, data) => {
    try {
        if (!db) return null;
        
        const docRef = await db.collection(collection).add({
            ...data,
            createdAt: new Date(),
            updatedAt: new Date()
        });
        
        return docRef.id;
    } catch (error) {
        console.error(`Error creating document in ${collection}:`, error);
        return null;
    }
};

// Utility function to update a document
const updateDocument = async (collection, id, data) => {
    try {
        if (!db) return false;
        
        await db.collection(collection).doc(id).update({
            ...data,
            updatedAt: new Date()
        });
        
        return true;
    } catch (error) {
        console.error(`Error updating document ${id} in ${collection}:`, error);
        return false;
    }
};

// Utility function to delete a document
const deleteDocument = async (collection, id) => {
    try {
        if (!db) return false;
        
        await db.collection(collection).doc(id).delete();
        return true;
    } catch (error) {
        console.error(`Error deleting document ${id} from ${collection}:`, error);
        return false;
    }
};

module.exports = {
    initializeFirebase,
    getFirestore,
    isFirebaseInitialized,
    COLLECTIONS,
    getDocumentById,
    createDocument,
    updateDocument,
    deleteDocument
};

