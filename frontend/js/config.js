/* ═══════════════════════════════════════════
   CONFIG — single source of truth for the app
   Edit API_BASE to point to your deployed backend.
═══════════════════════════════════════════ */
'use strict';

const CONFIG = {
  /**
   * Backend API base URL.
   * In production, point this at your Railway/Render URL,
   * e.g. 'https://ug-attendance-api.up.railway.app'
   */
  API_BASE: window.location.hostname === 'localhost'
    ? 'http://localhost:3001'
    : 'https://ug-attendance-api.up.railway.app',   // ← change this to your backend URL

  /**
   * Firebase is used ONLY for real-time listeners
   * (so check-ins appear live on the lecturer's screen).
   * All writes go through the secure backend API.
   * Replace with your own Firebase web config.
   */
  FIREBASE: {
    apiKey:            'YOUR_API_KEY',
    authDomain:        'YOUR_PROJECT.firebaseapp.com',
    databaseURL:       'https://YOUR_PROJECT-default-rtdb.firebaseio.com',
    projectId:         'YOUR_PROJECT',
    storageBucket:     'YOUR_PROJECT.appspot.com',
    messagingSenderId: 'YOUR_SENDER_ID',
    appId:             'YOUR_APP_ID',
  },

  UG_DEPARTMENTS: [
    // College of Basic & Applied Sciences
    'Biochemistry, Cell & Molecular Biology',
    'Chemistry',
    'Computer Science',
    'Earth Science',
    'Food Science & Nutrition',
    'Mathematics',
    'Physics',
    'Plant & Environmental Biology',
    'Statistics & Actuarial Science',
    'Zoology',
    // College of Health Sciences
    'Anatomy & Cell Biology',
    'Child Health',
    'Community Health',
    'Medical Laboratory Sciences',
    'Nursing',
    'Optometry',
    'Pharmacy Practice',
    'Pharmacognosy & Herbal Medicine',
    'Surgery',
    // College of Humanities
    'African Studies',
    'Communication Studies',
    'Dance Studies',
    'English',
    'French',
    'Geography & Resource Development',
    'History',
    'Information Studies',
    'Linguistics',
    'Music',
    'Philosophy & Classics',
    'Political Science',
    'Psychology',
    'Religious Studies',
    'Sociology',
    'Theatre Arts',
    // College of Education
    'Arts & Social Sciences Education',
    'Basic Education',
    'Curriculum & Teaching',
    'Educational Foundations',
    'Physical Education & Sport Sciences',
    'Science & Mathematics Education',
    'Teacher Education',
    // UGBS
    'Accounting',
    'Banking & Finance',
    'Business Administration',
    'Economics',
    'Human Resource Management',
    'Management Information Systems',
    'Marketing & Entrepreneurship',
    'Operations & Management Information Systems',
    'Public Administration',
    // Other
    'Law',
    'Agricultural Engineering',
    'Biomedical Engineering',
    'Civil Engineering',
    'Computer Engineering',
    'Electrical & Electronic Engineering',
    'Mechanical Engineering',
    'Agricultural Economics & Agribusiness',
    'Animal Science',
    'Crop Science',
    'Soil Science',
    'Parasitology',
    'Virology',
    'Epidemiology',
    'Social, Statistical & Economic Research',
    'Interdisciplinary Studies',
    'General Studies',
  ].sort(),

  TOKEN_KEY:   'ug_qr_access',
  REFRESH_KEY: 'ug_qr_refresh',
  USER_KEY:    'ug_qr_user',
};

/* Initialise Firebase for realtime listeners only */
try {
  if (!CONFIG.FIREBASE.apiKey.startsWith('YOUR_') && !firebase.apps?.length) {
    firebase.initializeApp(CONFIG.FIREBASE);
    CONFIG.fbDb = firebase.database();
  }
} catch (e) { console.warn('Firebase init skipped:', e.message); }
