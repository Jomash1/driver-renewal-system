// Driver Dashboard JavaScript

// Global variables
let currentDriver = null;
let licenseData = null;

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeDriverDashboard();
});

// Initialize Driver Dashboard
function initializeDriverDashboard() {
    // Check authentication
    checkDriverAuth();
    
    // Load driver data
    loadDriverData();
    
    // Initialize event listeners
    initializeDriverEventListeners();
    
    // Load dashboard data
    loadDashboardData();
}

// Check Driver Authentication
function checkDriverAuth() {
    const token = localStorage.getItem('authToken');
    const userData = localStorage.getItem('userData');
    
    if (!token || !userData) {
        window.location.href = '/';
        return;
    }
    
    currentDriver = JSON.parse(userData);
    
    if (currentDriver.role !== 'driver') {
        window.location.href = '/';
        return;
    }
    
    // Update user name in navigation
    document.getElementById('userName').textContent = currentDriver.name;
}

// Load Driver Data
async function loadDriverData() {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/driver/profile', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            currentDriver = { ...currentDriver, ...data };
            updateDriverProfile(data);
        }
    } catch (error) {
        console.error('Error loading driver data:', error);
    }
}

// Initialize Event Listeners
function initializeDriverEventListeners() {
    // License form submission
    const licenseForm = document.getElementById('licenseForm');
    if (licenseForm) {
        licenseForm.addEventListener('submit', handleLicenseUpdate);
    }
    
    // Notification preferences form
    const notificationForm = document.getElementById('notificationForm');
    if (notificationForm) {
        notificationForm.addEventListener('submit', handleNotificationPreferences);
    }
    
    // Payment form
    const paymentForm = document.getElementById('paymentForm');
    if (paymentForm) {
        paymentForm.addEventListener('submit', handlePayment);
    }
}

// Load Dashboard Data
async function loadDashboardData() {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/driver/dashboard', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            updateDashboardStats(data);
        }
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        // Use mock data for demonstration
        updateDashboardStats(getMockDashboardData());
    }
}

// Update Dashboard Statistics
function updateDashboardStats(data) {
    // Update license status
    const licenseStatus = document.getElementById('licenseStatus');
    const licenseExpiry = document.getElementById('licenseExpiry');
    
    if (data.license) {
        licenseStatus.textContent = data.license.status || 'Active';
        licenseExpiry.textContent = `Expires: ${formatDate(data.license.expiryDate) || 'Not set'}`;
        
        // Update license status badge
        const statusBadge = document.getElementById('licenseStatusBadge');
        if (statusBadge) {
            statusBadge.textContent = data.license.status || 'Active';
            statusBadge.className = `license-status-badge ${getStatusClass(data.license.status)}`;
        }
    }
    
    // Update notification count
    const notificationCount = document.getElementById('notificationCount');
    if (notificationCount) {
        notificationCount.textContent = data.unreadNotifications || 0;
    }
    
    // Update payment info
    const lastPayment = document.getElementById('lastPayment');
    const paymentDate = document.getElementById('paymentDate');
    
    if (data.lastPayment) {
        lastPayment.textContent = `KSh ${data.lastPayment.amount}`;
        paymentDate.textContent = formatDate(data.lastPayment.date);
    }
    
    // Update renewal info
    const nextRenewal = document.getElementById('nextRenewal');
    const daysUntilRenewal = document.getElementById('daysUntilRenewal');
    
    if (data.license && data.license.expiryDate) {
        const expiryDate = new Date(data.license.expiryDate);
        const today = new Date();
        const daysLeft = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
        
        nextRenewal.textContent = formatDate(data.license.expiryDate);
        daysUntilRenewal.textContent = `${daysLeft} days remaining`;
    }
}

// Update Driver Profile Information
function updateDriverProfile(data) {
    // Update license information section
    const elements = {
        'licenseNumber': data.licenseNumber || 'Not provided',
        'fullName': currentDriver.name,
        'idNumber': currentDriver.idNumber || 'Not provided',
        'issueDate': formatDate(data.issueDate) || 'Not provided',
        'expiryDate': formatDate(data.expiryDate) || 'Not provided',
        'licenseCategory': data.licenseCategory || 'Not provided'
    };
    
    Object.keys(elements).forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = elements[id];
        }
    });
    
    // Update renewal summary
    const renewalElements = {
        'renewalLicenseNumber': data.licenseNumber || 'Not provided',
        'renewalCurrentExpiry': formatDate(data.expiryDate) || 'Not provided',
        'renewalNewExpiry': calculateNewExpiryDate(data.expiryDate)
    };
    
    Object.keys(renewalElements).forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = renewalElements[id];
        }
    });
}

// Show Dashboard Section
function showSection(sectionId) {
    // Hide all sections
    const sections = document.querySelectorAll('.dashboard-section');
    sections.forEach(section => {
        section.classList.remove('active');
    });
    
    // Show selected section
    const targetSection = document.getElementById(sectionId);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Update menu items
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.classList.remove('active');
    });
    
    const activeMenuItem = document.querySelector(`[onclick="showSection('${sectionId}')"]`);
    if (activeMenuItem) {
        activeMenuItem.classList.add('active');
    }
}

// Edit License Information
function editLicenseInfo() {
    const editForm = document.getElementById('licenseEditForm');
    if (editForm) {
        editForm.style.display = 'block';
        
        // Populate form with current data
        if (licenseData) {
            document.getElementById('editLicenseNumber').value = licenseData.licenseNumber || '';
            document.getElementById('editLicenseCategory').value = licenseData.licenseCategory || '';
            document.getElementById('editIssueDate').value = licenseData.issueDate || '';
            document.getElementById('editExpiryDate').value = licenseData.expiryDate || '';
        }
    }
}

// Cancel Edit License
function cancelEditLicense() {
    const editForm = document.getElementById('licenseEditForm');
    if (editForm) {
        editForm.style.display = 'none';
    }
}

// Handle License Update
async function handleLicenseUpdate(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const licenseData = {
        licenseNumber: formData.get('licenseNumber'),
        licenseCategory: formData.get('licenseCategory'),
        issueDate: formData.get('issueDate'),
        expiryDate: formData.get('expiryDate')
    };
    
    try {
        showLoading('Updating license information...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/driver/license', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(licenseData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess('License information updated successfully!');
            updateDriverProfile(result.license);
            cancelEditLicense();
        } else {
            showError(result.message || 'Failed to update license information.');
        }
        
    } catch (error) {
        console.error('License update error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
}

// Handle Notification Preferences
async function handleNotificationPreferences(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const preferences = {
        smsNotifications: formData.get('smsNotifications') === 'on',
        emailNotifications: formData.get('emailNotifications') === 'on',
        reminder3months: formData.get('reminder3months') === 'on',
        reminder1month: formData.get('reminder1month') === 'on',
        reminder1week: formData.get('reminder1week') === 'on',
        reminder1day: formData.get('reminder1day') === 'on'
    };
    
    try {
        showLoading('Saving preferences...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/driver/preferences', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(preferences)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess('Notification preferences saved successfully!');
        } else {
            showError(result.message || 'Failed to save preferences.');
        }
        
    } catch (error) {
        console.error('Preferences update error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
}

// Handle Payment
async function handlePayment(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const phoneNumber = formData.get('phone');
    
    if (!validatePhone(phoneNumber)) {
        showError('Please enter a valid M-Pesa phone number (e.g., +254712345678)');
        return;
    }
    
    const paymentData = {
        phoneNumber: phoneNumber,
        amount: 3000,
        description: 'License Renewal Fee'
    };
    
    try {
        showLoading('Initiating M-Pesa payment...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/payments/mpesa', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(paymentData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess('Payment request sent! Please check your phone for M-Pesa prompt.');
            // Poll for payment status
            pollPaymentStatus(result.checkoutRequestId);
        } else {
            showError(result.message || 'Payment initiation failed.');
        }
        
    } catch (error) {
        console.error('Payment error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
}

// Poll Payment Status
async function pollPaymentStatus(checkoutRequestId) {
    let attempts = 0;
    const maxAttempts = 30; // 5 minutes with 10-second intervals
    
    const pollInterval = setInterval(async () => {
        attempts++;
        
        try {
            const token = localStorage.getItem('authToken');
            const response = await fetch(`/api/payments/status/${checkoutRequestId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            const result = await response.json();
            
            if (result.status === 'completed') {
                clearInterval(pollInterval);
                showSuccess('Payment completed successfully! Your license renewal is being processed.');
                loadDashboardData(); // Refresh dashboard data
            } else if (result.status === 'failed' || attempts >= maxAttempts) {
                clearInterval(pollInterval);
                showError('Payment was not completed. Please try again.');
            }
            
        } catch (error) {
            console.error('Payment status check error:', error);
            if (attempts >= maxAttempts) {
                clearInterval(pollInterval);
                showError('Unable to verify payment status. Please contact support.');
            }
        }
    }, 10000); // Check every 10 seconds
}

// Mark Notification as Read
function markAsRead(button) {
    const notificationItem = button.closest('.notification-item');
    if (notificationItem) {
        notificationItem.classList.remove('unread');
        button.style.display = 'none';
        
        // Update notification count
        const countElement = document.getElementById('notificationCount');
        if (countElement) {
            const currentCount = parseInt(countElement.textContent) || 0;
            countElement.textContent = Math.max(0, currentCount - 1);
        }
    }
}

// Download Receipt
function downloadReceipt(receiptId) {
    // In a real implementation, this would download the receipt
    showInfo(`Downloading receipt ${receiptId}...`);
    
    // Simulate download
    setTimeout(() => {
        showSuccess('Receipt downloaded successfully!');
    }, 1000);
}

// Update License Info (Quick Action)
function updateLicenseInfo() {
    showSection('license');
    setTimeout(() => {
        editLicenseInfo();
    }, 100);
}

// Upload License Copy
function uploadLicense() {
    showInfo('License upload feature coming soon!');
}

// Utility Functions
function formatDate(dateString) {
    if (!dateString) return null;
    
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

function calculateNewExpiryDate(currentExpiryDate) {
    if (!currentExpiryDate) return 'Not available';
    
    const currentExpiry = new Date(currentExpiryDate);
    const newExpiry = new Date(currentExpiry);
    newExpiry.setFullYear(newExpiry.getFullYear() + 3); // Add 3 years
    
    return formatDate(newExpiry.toISOString());
}

function getStatusClass(status) {
    switch (status?.toLowerCase()) {
        case 'active': return 'success';
        case 'expiring soon': return 'warning';
        case 'expired': return 'danger';
        default: return 'success';
    }
}

function validatePhone(phone) {
    const kenyanPhoneRegex = /^\+254[0-9]{9}$/;
    return kenyanPhoneRegex.test(phone);
}

// Mock Data for Development
function getMockDashboardData() {
    return {
        license: {
            status: 'Active',
            expiryDate: '2024-12-15',
            licenseNumber: 'DL123456789',
            licenseCategory: 'B',
            issueDate: '2021-12-15'
        },
        unreadNotifications: 2,
        lastPayment: {
            amount: 3000,
            date: '2024-01-15'
        }
    };
}

// Profile and Settings Functions
function showProfile() {
    showSection('license');
}

function showSettings() {
    showSection('notifications');
}

// Logout Function
function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userData');
    showSuccess('Logged out successfully!');
    
    setTimeout(() => {
        window.location.href = '/';
    }, 1000);
}

