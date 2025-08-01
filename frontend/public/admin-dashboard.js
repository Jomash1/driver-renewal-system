// Admin Dashboard JavaScript

// Global variables
let currentAdmin = null;
let driversData = [];
let paymentsData = [];
let chartsInitialized = false;

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeAdminDashboard();
});

// Initialize Admin Dashboard
function initializeAdminDashboard() {
    // Check authentication
    checkAdminAuth();
    
    // Load admin data
    loadAdminData();
    
    // Initialize event listeners
    initializeAdminEventListeners();
    
    // Load dashboard data
    loadAdminDashboardData();
    
    // Initialize charts
    initializeCharts();
}

// Check Admin Authentication
function checkAdminAuth() {
    const token = localStorage.getItem('authToken');
    const userData = localStorage.getItem('userData');
    
    if (!token || !userData) {
        window.location.href = '/';
        return;
    }
    
    currentAdmin = JSON.parse(userData);
    
    if (currentAdmin.role !== 'admin') {
        window.location.href = '/';
        return;
    }
    
    // Update user name in navigation
    document.getElementById('userName').textContent = currentAdmin.name;
}

// Load Admin Data
async function loadAdminData() {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/admin/profile', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            currentAdmin = { ...currentAdmin, ...data };
        }
    } catch (error) {
        console.error('Error loading admin data:', error);
    }
}

// Initialize Event Listeners
function initializeAdminEventListeners() {
    // Driver search
    const driverSearch = document.getElementById('driverSearch');
    if (driverSearch) {
        driverSearch.addEventListener('input', filterDrivers);
    }
    
    // Status and category filters
    const statusFilter = document.getElementById('statusFilter');
    const categoryFilter = document.getElementById('categoryFilter');
    
    if (statusFilter) statusFilter.addEventListener('change', filterDrivers);
    if (categoryFilter) categoryFilter.addEventListener('change', filterDrivers);
    
    // Forms
    const newDriverForm = document.getElementById('newDriverForm');
    if (newDriverForm) {
        newDriverForm.addEventListener('submit', handleAddDriver);
    }
    
    const bulkNotificationForm = document.getElementById('bulkNotificationForm');
    if (bulkNotificationForm) {
        bulkNotificationForm.addEventListener('submit', handleBulkNotification);
    }
    
    // Settings forms
    const settingsForms = ['generalSettingsForm', 'notificationSettingsForm', 'paymentSettingsForm', 'apiSettingsForm'];
    settingsForms.forEach(formId => {
        const form = document.getElementById(formId);
        if (form) {
            form.addEventListener('submit', handleSettingsUpdate);
        }
    });
}

// Load Admin Dashboard Data
async function loadAdminDashboardData() {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/admin/dashboard', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            updateAdminStats(data);
            driversData = data.drivers || [];
            paymentsData = data.payments || [];
            updateDriversTable();
            updatePaymentsTable();
        } else {
            // Use mock data for demonstration
            const mockData = getMockAdminData();
            updateAdminStats(mockData);
            driversData = mockData.drivers;
            paymentsData = mockData.payments;
            updateDriversTable();
            updatePaymentsTable();
        }
    } catch (error) {
        console.error('Error loading admin dashboard data:', error);
        // Use mock data
        const mockData = getMockAdminData();
        updateAdminStats(mockData);
        driversData = mockData.drivers;
        paymentsData = mockData.payments;
        updateDriversTable();
        updatePaymentsTable();
    }
}

// Update Admin Statistics
function updateAdminStats(data) {
    const stats = {
        'totalDrivers': data.totalDrivers || 1247,
        'expiringSoon': data.expiringSoon || 156,
        'monthlyRevenue': `KSh ${(data.monthlyRevenue || 468000).toLocaleString()}`,
        'notificationsSent': data.notificationsSent || 2341
    };
    
    Object.keys(stats).forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = stats[id];
        }
    });
}

// Update Drivers Table
function updateDriversTable() {
    const tbody = document.getElementById('driversTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    driversData.forEach(driver => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${driver.name}</td>
            <td>${driver.licenseNumber || 'Not provided'}</td>
            <td>${driver.idNumber}</td>
            <td>${driver.licenseCategory || 'N/A'}</td>
            <td>${formatDate(driver.expiryDate) || 'Not set'}</td>
            <td><span class="status-badge ${getStatusClass(driver.status)}">${driver.status}</span></td>
            <td>
                <button class="btn-small" onclick="viewDriver('${driver.id}')">View</button>
                <button class="btn-small" onclick="editDriver('${driver.id}')">Edit</button>
                <button class="btn-small danger" onclick="deleteDriver('${driver.id}')">Delete</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Update Payments Table
function updatePaymentsTable() {
    const tbody = document.getElementById('paymentsAdminTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    paymentsData.forEach(payment => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${formatDateTime(payment.date)}</td>
            <td>${payment.driverName}</td>
            <td>${payment.licenseNumber}</td>
            <td>KSh ${payment.amount.toLocaleString()}</td>
            <td>${payment.mpesaCode || '-'}</td>
            <td><span class="status-badge ${getStatusClass(payment.status)}">${payment.status}</span></td>
            <td>
                <button class="btn-small" onclick="viewPayment('${payment.id}')">View</button>
                ${payment.status === 'Completed' ? 
                    `<button class="btn-small" onclick="refundPayment('${payment.id}')">Refund</button>` :
                    payment.status === 'Pending' ?
                        `<button class="btn-small" onclick="cancelPayment('${payment.id}')">Cancel</button>` :
                        `<button class="btn-small" onclick="retryPayment('${payment.id}')">Retry</button>`
                }
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Filter Drivers
function filterDrivers() {
    const searchTerm = document.getElementById('driverSearch').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;
    const categoryFilter = document.getElementById('categoryFilter').value;
    
    const filteredDrivers = driversData.filter(driver => {
        const matchesSearch = !searchTerm || 
            driver.name.toLowerCase().includes(searchTerm) ||
            (driver.licenseNumber && driver.licenseNumber.toLowerCase().includes(searchTerm)) ||
            driver.idNumber.includes(searchTerm);
            
        const matchesStatus = !statusFilter || driver.status.toLowerCase() === statusFilter;
        const matchesCategory = !categoryFilter || driver.licenseCategory === categoryFilter;
        
        return matchesSearch && matchesStatus && matchesCategory;
    });
    
    updateDriversTableWithData(filteredDrivers);
}

// Update Drivers Table with Filtered Data
function updateDriversTableWithData(drivers) {
    const tbody = document.getElementById('driversTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    drivers.forEach(driver => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${driver.name}</td>
            <td>${driver.licenseNumber || 'Not provided'}</td>
            <td>${driver.idNumber}</td>
            <td>${driver.licenseCategory || 'N/A'}</td>
            <td>${formatDate(driver.expiryDate) || 'Not set'}</td>
            <td><span class="status-badge ${getStatusClass(driver.status)}">${driver.status}</span></td>
            <td>
                <button class="btn-small" onclick="viewDriver('${driver.id}')">View</button>
                <button class="btn-small" onclick="editDriver('${driver.id}')">Edit</button>
                <button class="btn-small danger" onclick="deleteDriver('${driver.id}')">Delete</button>
            </td>
        `;
        tbody.appendChild(row);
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
    
    // Initialize charts if showing dashboard
    if (sectionId === 'dashboard' && !chartsInitialized) {
        setTimeout(initializeCharts, 100);
    }
}

// Initialize Charts
function initializeCharts() {
    if (chartsInitialized) return;
    
    try {
        // Renewals Chart
        const renewalsCtx = document.getElementById('renewalsChart');
        if (renewalsCtx) {
            new Chart(renewalsCtx, {
                type: 'line',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'License Renewals',
                        data: [120, 135, 156, 142, 168, 156],
                        borderColor: 'rgb(0, 107, 63)',
                        backgroundColor: 'rgba(0, 107, 63, 0.1)',
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }
        
        // Payments Chart
        const paymentsCtx = document.getElementById('paymentsChart');
        if (paymentsCtx) {
            new Chart(paymentsCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Completed', 'Pending', 'Failed'],
                    datasets: [{
                        data: [85, 10, 5],
                        backgroundColor: [
                            'rgb(0, 107, 63)',
                            'rgb(255, 193, 7)',
                            'rgb(206, 17, 38)'
                        ]
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
        
        // Report Chart
        const reportCtx = document.getElementById('reportChart');
        if (reportCtx) {
            new Chart(reportCtx, {
                type: 'bar',
                data: {
                    labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
                    datasets: [{
                        label: 'Renewals',
                        data: [45, 52, 38, 61],
                        backgroundColor: 'rgba(0, 107, 63, 0.8)'
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }
        
        chartsInitialized = true;
    } catch (error) {
        console.error('Error initializing charts:', error);
    }
}

// Driver Management Functions
function showAddDriverForm() {
    const form = document.getElementById('addDriverForm');
    if (form) {
        form.style.display = 'block';
    }
}

function hideAddDriverForm() {
    const form = document.getElementById('addDriverForm');
    if (form) {
        form.style.display = 'none';
        form.querySelector('form').reset();
    }
}

async function handleAddDriver(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const driverData = {
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        idNumber: formData.get('idNumber'),
        licenseNumber: formData.get('licenseNumber'),
        category: formData.get('category'),
        issueDate: formData.get('issueDate'),
        expiryDate: formData.get('expiryDate')
    };
    
    try {
        showLoading('Adding new driver...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/admin/drivers', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(driverData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess('Driver added successfully!');
            hideAddDriverForm();
            loadAdminDashboardData(); // Refresh data
        } else {
            showError(result.message || 'Failed to add driver.');
        }
        
    } catch (error) {
        console.error('Add driver error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
}

function viewDriver(driverId) {
    const driver = driversData.find(d => d.id === driverId);
    if (driver) {
        showInfo(`Viewing driver: ${driver.name}`);
        // In a real implementation, this would open a detailed view modal
    }
}

function editDriver(driverId) {
    const driver = driversData.find(d => d.id === driverId);
    if (driver) {
        showInfo(`Editing driver: ${driver.name}`);
        // In a real implementation, this would open an edit modal
    }
}

async function deleteDriver(driverId) {
    const driver = driversData.find(d => d.id === driverId);
    if (!driver) return;
    
    if (!confirm(`Are you sure you want to delete ${driver.name}?`)) {
        return;
    }
    
    try {
        showLoading('Deleting driver...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch(`/api/admin/drivers/${driverId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            showSuccess('Driver deleted successfully!');
            loadAdminDashboardData(); // Refresh data
        } else {
            const result = await response.json();
            showError(result.message || 'Failed to delete driver.');
        }
        
    } catch (error) {
        console.error('Delete driver error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
}

// Notification Management Functions
async function handleBulkNotification(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const notificationData = {
        type: formData.get('type'),
        audience: formData.get('audience'),
        message: formData.get('message'),
        sendSMS: formData.get('sendSMS') === 'on',
        sendEmail: formData.get('sendEmail') === 'on'
    };
    
    if (!notificationData.sendSMS && !notificationData.sendEmail) {
        showError('Please select at least one notification method (SMS or Email).');
        return;
    }
    
    try {
        showLoading('Sending bulk notification...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/admin/notifications/bulk', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(notificationData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess(`Notification sent successfully to ${result.recipientCount} drivers!`);
            e.target.reset();
        } else {
            showError(result.message || 'Failed to send notification.');
        }
        
    } catch (error) {
        console.error('Bulk notification error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
}

// Payment Management Functions
function viewPayment(paymentId) {
    const payment = paymentsData.find(p => p.id === paymentId);
    if (payment) {
        showInfo(`Viewing payment: ${payment.mpesaCode || paymentId}`);
        // In a real implementation, this would show payment details
    }
}

async function refundPayment(paymentId) {
    if (!confirm('Are you sure you want to refund this payment?')) {
        return;
    }
    
    try {
        showLoading('Processing refund...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch(`/api/admin/payments/${paymentId}/refund`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess('Refund processed successfully!');
            loadAdminDashboardData(); // Refresh data
        } else {
            showError(result.message || 'Failed to process refund.');
        }
        
    } catch (error) {
        console.error('Refund error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
}

function cancelPayment(paymentId) {
    showInfo('Payment cancellation feature coming soon!');
}

function retryPayment(paymentId) {
    showInfo('Payment retry feature coming soon!');
}

// Reports Functions
function generateReport() {
    const reportType = document.getElementById('reportType').value;
    const dateRange = document.getElementById('dateRange').value;
    
    showLoading('Generating report...');
    
    // Simulate report generation
    setTimeout(() => {
        hideLoading();
        showSuccess(`${reportType} report generated for ${dateRange}!`);
    }, 2000);
}

function exportReport() {
    showLoading('Exporting report to PDF...');
    
    // Simulate PDF export
    setTimeout(() => {
        hideLoading();
        showSuccess('Report exported successfully!');
    }, 1500);
}

// Settings Functions
function showSettingsTab(tabName) {
    // Hide all tabs
    const tabs = document.querySelectorAll('.settings-tab');
    tabs.forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Show selected tab
    const targetTab = document.getElementById(`${tabName}Settings`);
    if (targetTab) {
        targetTab.classList.add('active');
    }
    
    // Update tab buttons
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
        btn.classList.remove('active');
    });
    
    const activeButton = document.querySelector(`[onclick="showSettingsTab('${tabName}')"]`);
    if (activeButton) {
        activeButton.classList.add('active');
    }
}

async function handleSettingsUpdate(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const settings = {};
    
    for (let [key, value] of formData.entries()) {
        settings[key] = value;
    }
    
    try {
        showLoading('Saving settings...');
        
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/admin/settings', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(settings)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showSuccess('Settings saved successfully!');
        } else {
            showError(result.message || 'Failed to save settings.');
        }
        
    } catch (error) {
        console.error('Settings update error:', error);
        showError('Network error. Please try again.');
    } finally {
        hideLoading();
    }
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

function formatDateTime(dateString) {
    if (!dateString) return null;
    
    const date = new Date(dateString);
    return date.toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusClass(status) {
    switch (status?.toLowerCase()) {
        case 'active':
        case 'completed':
        case 'success':
            return 'success';
        case 'expiring soon':
        case 'pending':
        case 'warning':
            return 'warning';
        case 'expired':
        case 'failed':
        case 'danger':
            return 'danger';
        default:
            return 'success';
    }
}

// Mock Data for Development
function getMockAdminData() {
    return {
        totalDrivers: 1247,
        expiringSoon: 156,
        monthlyRevenue: 468000,
        notificationsSent: 2341,
        drivers: [
            {
                id: '1',
                name: 'John Kamau',
                licenseNumber: 'DL123456789',
                idNumber: '12345678',
                licenseCategory: 'B',
                expiryDate: '2024-12-15',
                status: 'Active'
            },
            {
                id: '2',
                name: 'Mary Wanjiku',
                licenseNumber: 'DL987654321',
                idNumber: '87654321',
                licenseCategory: 'B',
                expiryDate: '2024-02-28',
                status: 'Expiring Soon'
            },
            {
                id: '3',
                name: 'Peter Ochieng',
                licenseNumber: 'DL456789123',
                idNumber: '45678912',
                licenseCategory: 'C',
                expiryDate: '2023-11-30',
                status: 'Expired'
            }
        ],
        payments: [
            {
                id: '1',
                date: '2024-01-15T14:30:00',
                driverName: 'John Kamau',
                licenseNumber: 'DL123456789',
                amount: 3000,
                mpesaCode: 'QA12B3C4D5',
                status: 'Completed'
            },
            {
                id: '2',
                date: '2024-01-15T13:45:00',
                driverName: 'Mary Wanjiku',
                licenseNumber: 'DL987654321',
                amount: 3000,
                mpesaCode: null,
                status: 'Pending'
            },
            {
                id: '3',
                date: '2024-01-15T12:20:00',
                driverName: 'Peter Ochieng',
                licenseNumber: 'DL456789123',
                amount: 3000,
                mpesaCode: null,
                status: 'Failed'
            }
        ]
    };
}

// Profile and Settings Functions
function showProfile() {
    showInfo('Admin profile management coming soon!');
}

function showSettings() {
    showSection('settings');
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

