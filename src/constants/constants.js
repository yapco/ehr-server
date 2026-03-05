export default {
  validationAction: {
    signUp: 'SignUp',
    resetPassword: 'ResetPassword',
  },
  loginStatus: {
    success: 'SUCCESS',
    invalidAccount: 'INVALID_ACCOUNT',
    inactiveAccount: 'INACTIVE_ACCOUNT',
  },
  // userRole: {
  //   editor: "Editor",
  //   doctor: "Doctor",
  //   assignee: "Assignee",
  //   admin: "Admin",
  // },
  canBeDeletedStatus: ['Canceled', 'Finished'],
  mailTemplate: {
    verificationCode: 'verification-code',
    verificationLogin: 'verification-login',
    uploadedFileToTeam: 'uploaded-file-to-team',
    uploadedFileToUser: 'uploaded-file-to-user',
    uploadedTranscriptionToTeam: 'uploaded-transcription-to-team',
    uploadedTranscriptionToUser: 'uploaded-transcription-to-user',
    inviteUser: 'invite-user',
    inviteEmployee: 'invite-user-employee',
    forgotPasswordEmployee: 'forgot-user-password-employee',
  },
};

// export const USER_ROLE = {
//   EDITOR: "Editor",
//   ASSIGNEE: "Assignee",
//   ADMIN: "Admin",
//   USER: "USER",
// };

export const USER_STATUS = {
  ACTIVATED: 'Activated',
  DEACTIVATED: 'Deactivated',
};

export const COMMON = {
  SUCCESS: 'SUCCESS',
};

export const PASSWORD_RULE_REGEX = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*])[a-zA-Z0-9!@#$%^&*]{7,32}$/;

export const timeType = [
  { type: 'seconds', value: 'ss' },
  { type: 'mins', value: 'mm' },
  { type: 'hour', value: 'hh' },
  { type: 'hours', value: 'hh' },
];

export const APPOINTMENT_STATUS = {
  SCHEDULE: 'SCHEDULE',
  CHECKEDIN: 'CHECKED-IN',
  UNASSIGNED: 'UNASSIGNED',
};

export const INVENTORY_TYPES = {
  INTERNAL_INVENTORY: 'INTERNAL_INVENTORY',
  EXTERNAL_INVENTORY: 'EXTERNAL_INVENTORY',
};

export const patientDemographicsReports = [
  { table: 'HEALTH_CONDITION', value: 1 },
  { table: 'PATIENT_ALLERGIES', value: 2, column: 'ALLERGY_AGENT' }, // Allergies
  { table: 'VITALS', value: 3 },
  { table: 'SKELETAL_BUTTONS', value: 4, column: 'NOTES' }, // Visit reasons
  { table: 'MEDICATIONS', value: 5, column: 'MEDICINE_NAME' }, // Medication
  { table: 'LAB_RESULT', value: 6 }, // Lab Results
  { table: 'LABORATORIES', value: 14, column: 'NAME', labType: 1 }, // Lab
  { table: 'LABORATORIES', value: 7, column: 'NAME', labType: 2 }, // Radiology
  { table: 'ADMISSION', value: 8, column: 'DATE_ADMITTED' }, // Admission
  { table: 'ADMISSION', value: 9, column: 'NOTES' }, // Admission reasons
  { table: 'ASSIGNMENTS', value: 10, column: 'DATE_CREATED', assignment_status: 'discharge' }, // Discharge
  { table: 'MEDICAL_PROCEDURE', value: 11 }, // Surgical procedure
  { table: 'MORTALITY', value: 12 }, // Mortality
  { table: 'Readmission', value: 13 }, // Readmission
]

export const DEFAULT_STATIC_DATA = [
  { TYPE: 'TYPE', NAME: 'Medical Procedure Examination' },
  { TYPE: 'CATEGORY', NAME: 'Accommodations' },
  { TYPE: 'TYPE', NAME: 'Pathology Procedures' },
  { TYPE: 'CATEGORY', NAME: 'Procedures' },
  { TYPE: 'TYPE', NAME: 'Autopsy Procedures' },
  { TYPE: 'TYPE', NAME: 'Other Procedures' },
  { TYPE: 'CATEGORY', NAME: 'Services' },
  { TYPE: 'TYPE', NAME: 'Examination' },
  { TYPE: 'TYPE', NAME: 'Room' },
  { TYPE: 'CATEGORY', NAME: 'Room Admission' },
  { TYPE: 'TYPE', NAME: 'Procedures' },
  { TYPE: 'TYPE', NAME: 'Atherectomy' },
  { TYPE: 'CATEGORY', NAME: 'Laboratory' },
  { TYPE: 'TYPE', NAME: 'Angina' },
  { TYPE: 'TYPE', NAME: 'Post Mortem Pathology Room' },
  { TYPE: 'CATEGORY', NAME: 'Radiology' },
  { TYPE: 'TYPE', NAME: 'Capsules' },
  { TYPE: 'TYPE', NAME: 'Syrup' },
  { TYPE: 'CATEGORY', NAME: 'Examination' },
  { TYPE: 'TYPE', NAME: 'Medicine' },
  { TYPE: 'TYPE', NAME: 'Ward' },
  { TYPE: 'CATEGORY', NAME: 'Medicine' },
  { TYPE: 'TYPE', NAME: 'Tablets' },
  { TYPE: 'TYPE', NAME: 'ER' },
  { TYPE: 'TYPE', NAME: 'Postmortem Rooms' },
  { TYPE: 'TYPE', NAME: 'General Drugs' },
  { TYPE: 'CATEGORY', NAME: 'Nurses' },
]

export const employeeReportsArr = [
  { table: 'Efficiency', value: 1 },
  { table: 'Patient encounter', value: 2 },
  { table: 'Time off', value: 3 },
  { table: 'Scheduled work days', value: 4 },
  { table: 'Login reports', value: 5 },
  { table: 'Attendance sheet', value: 6 },
  { table: 'Documentation', value: 7 },
]

export const DEFAULT_DEPARTMENT = [
  {NAME:'Mortuary', DESCRIPTION: 'Mortuary Department', NUMBER_OF_FLOORS: 1},
  {NAME:'Pharmacy', DESCRIPTION: 'Pharmacy Department', NUMBER_OF_FLOORS: 1},
  {NAME:'Outpatient', DESCRIPTION: 'Outpatient Department', NUMBER_OF_FLOORS: 1},
  {NAME:'Inpatient Department', DESCRIPTION: 'Inpatient Department', NUMBER_OF_FLOORS: 1},
  {NAME:'Radiology', DESCRIPTION: 'Radiology Department', NUMBER_OF_FLOORS: 1},
  {NAME:'ER', DESCRIPTION: 'ER Department', NUMBER_OF_FLOORS: 1},
]


export const DEFAULT_ROOM_TYPES = [
  {NAME:'Ward', DESCRIPTION:'Ward description', COLOR:'#F9C137', IS_FOR_ADMISSION:0 },
  {NAME:'Executive / Suite', DESCRIPTION:'Executive / Suite description', COLOR:'#6E7586', IS_FOR_ADMISSION:0 },
  {NAME:'Private', DESCRIPTION:'Private description', COLOR:'#2477AF', IS_FOR_ADMISSION:0 },
  {NAME:'Emergency room', DESCRIPTION:'Emergency room description', COLOR:'#ED6764', IS_FOR_ADMISSION:0 },
  {NAME:'EIntensive Care Unit', DESCRIPTION:'Intensive Care Unit description', COLOR:'#741614', IS_FOR_ADMISSION:0 },
]
