'use strict';

/**
 * University of Ghana – System Constants
 * ----------------------------------------
 * Single source of truth for UG-specific rules,
 * domain validation, and all departments.
 */

const UG_DOMAINS = {
  STAFF: '.ug.edu.gh',       // lecturers: name@dept.ug.edu.gh  or  name@ug.edu.gh
  STUDENT: '@st.ug.edu.gh',  // teaching assistants: sid@st.ug.edu.gh
};

/** Validates a lecturer UG email */
function isLecturerEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const e = email.trim().toLowerCase();
  return e.endsWith('.ug.edu.gh') || e.endsWith('@ug.edu.gh');
}

/** Validates a teaching-assistant UG student email */
function isTAEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return email.trim().toLowerCase().endsWith('@st.ug.edu.gh');
}

/** All UG Departments (colleges → schools → departments) */
const UG_DEPARTMENTS = [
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
  'Emergency Medicine',
  'Internal Medicine & Therapeutics',
  'Medical Biochemistry',
  'Medical Laboratory Sciences',
  'Medical Pharmacology',
  'Obstetrics & Gynaecology',
  'Pathology',
  'Physiology',
  'Psychiatry',
  'Radiology',
  'Surgery',
  'Nursing',
  'Optometry',
  'Pharmacy Practice',
  'Pharmacognosy & Herbal Medicine',

  // College of Humanities
  'African Studies',
  'Classics',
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
  'Russian',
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

  // UGBS / Business School
  'Accounting',
  'Banking & Finance',
  'Business Administration',
  'Economics',
  'Human Resource Management',
  'Management Information Systems',
  'Marketing & Entrepreneurship',
  'Operations & Management Information Systems',
  'Public Administration',

  // School of Law
  'Law',

  // School of Engineering Sciences
  'Agricultural Engineering',
  'Biomedical Engineering',
  'Civil Engineering',
  'Computer Engineering',
  'Electrical & Electronic Engineering',
  'Food Process Engineering',
  'Materials Science & Engineering',
  'Mechanical Engineering',

  // School of Agriculture
  'Agricultural Economics & Agribusiness',
  'Animal Science',
  'Crop Science',
  'Soil Science',

  // Institute of African Studies
  'African Studies (Institute)',

  // Noguchi Memorial Institute
  'Parasitology',
  'Virology',
  'Immunology (Noguchi)',
  'Epidemiology',

  // ISSER
  'Social, Statistical & Economic Research',

  // Other
  'Interdisciplinary Studies',
  'General Studies',
];

module.exports = { UG_DOMAINS, UG_DEPARTMENTS, isLecturerEmail, isTAEmail };
