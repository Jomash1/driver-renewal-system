const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// --- Utility Functions for Validation and Auth ---

/**
 * Hashes a plain text password.
 * @param {string} password - The plain text password.
 * @returns {Promise<string>} The hashed password.
 */
async function hashPassword(password) {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
}

/**
 * Compares a plain text password with a hashed password.
 * @param {string} plainPassword - The plain text password.
 * @param {string} hashedPassword - The hashed password from the database.
 * @returns {Promise<boolean>} True if passwords match, false otherwise.
 */
async function comparePasswords(plainPassword, hashedPassword) {
    return bcrypt.compare(plainPassword, hashedPassword);
}

/**
 * Generates a JWT token.
 * @param {object} user - User object containing id, email, role.
 * @returns {string} The JWT token.
 */
function generateToken(user) {
    // Use JWT_EXPIRES_IN from environment variables, or default to '1h' (1 hour) if not set
    const expiresIn = process.env.JWT_EXPIRES_IN || '1h'; 
    return jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: expiresIn }
    );
}

/**
 * Middleware to protect routes (check for valid JWT token).
 * Populates req.user with user data from the token.
 */
function protect(req, res, next) {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ success: false, message: 'Not authorized to access this route (no token)' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // Attach user payload to request
        next();
    } catch (error) {
        console.error('Token verification error:', error);
        return res.status(401).json({ success: false, message: 'Not authorized to access this route (invalid token)' });
    }
}

/**
 * Middleware to authorize users based on roles.
 * @param {string[]} roles - Array of roles allowed to access the route.
 */
function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({ success: false, message: `User role ${req.user ? req.user.role : 'none'} is not authorized to access this route` });
        }
        next();
    };
}

/**
 * Validates an email address format.
 * @param {string} email
 * @returns {boolean}
 */
function isValidEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

/**
 * Validates a Kenyan phone number format.
 * This version first cleans the input and then applies a more precise regex.
 * Accepts: +2547XXXXXXXX, 07XXXXXXXX, 7XXXXXXXX, 01XXXXXXXX, +2541XXXXXXXX (where X are digits)
 * @param {string} phone
 * @returns {boolean}
 */
function isValidKenyanPhone(phone) {
    // Remove all non-digit characters (including spaces, dashes, parentheses, and plus sign for initial cleaning)
    let cleanedPhone = phone.replace(/[^0-9]/g, '');

    // Handle common Kenyan prefixes
    if (cleanedPhone.startsWith('254')) {
        cleanedPhone = cleanedPhone.substring(3); // Remove '254'
    } else if (cleanedPhone.startsWith('0')) {
        cleanedPhone = cleanedPhone.substring(1); // Remove '0'
    }

    // Now, the number should be 9 digits long and start with 7 or 1
    // Example: 715075855 (9 digits)
    const re = /^(7|1)[0-9]{8}$/; 
    return re.test(cleanedPhone);
}


/**
 * Validates a Kenyan ID number (7 or 8 digits).
 * @param {string} id
 * @returns {boolean}
 */
function isValidKenyanId(id) {
    const re = /^\d{7,8}$/;
    return re.test(id);
}

/**
 * Validates a Kenyan driver's license number (DL followed by 9 digits).
 * Example: DL123456789
 * @param {string} licenseNumber
 * @returns {boolean}
 */
function isValidLicenseNumber(licenseNumber) {
    const re = /^DL\d{9}$/; 
    return re.test(licenseNumber);
}

/**
 * Generates a mock license number.
 * @returns {string}
 */
function generateLicenseNumber() {
    const digits = Math.floor(100000000 + Math.random() * 900000000); // 9 random digits
    return `DL${digits}`;
}

/**
 * Sanitizes input string to prevent XSS.
 * @param {string} input
 * @returns {string} Sanitized string.
 */
function sanitizeInput(input) {
    if (typeof input !== 'string') {
        return input; // Return as is if not a string
    }
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        '/': '&#x2F;',
    };
    const reg = /[&<>"'/]/ig;
    return input.replace(reg, (match) => (map[match]));
}

module.exports = {
    hashPassword,
    comparePasswords,
    generateToken,
    protect,
    authorize,
    isValidEmail,
    isValidKenyanPhone,
    isValidKenyanId,
    isValidLicenseNumber,
    generateLicenseNumber,
    sanitizeInput
};
