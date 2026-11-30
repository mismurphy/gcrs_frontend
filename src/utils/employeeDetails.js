// --- Aadhaar: UIDAI numbers carry a Verhoeff check digit, so a 12-digit string
// is not enough — a typo'd digit has to be caught here, not by the backend. ---
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
];

export const isVerhoeffValid = (digits) => {
  let checksum = 0;
  const reversed = digits.split('').reverse();
  for (let i = 0; i < reversed.length; i++) {
    checksum = VERHOEFF_D[checksum][VERHOEFF_P[i % 8][Number(reversed[i])]];
  }
  return checksum === 0;
};

// Returns an error message, or true when the Aadhaar number is well formed.
export const validateAadhaar = (value, { required = true } = {}) => {
  const aadhaar = (value ?? '').toString().replace(/[\s-]/g, '');
  if (!aadhaar) return required ? 'Aadhaar number is required' : true;
  if (!/^[0-9]+$/.test(aadhaar)) return 'Aadhaar number must contain only digits';
  if (aadhaar.length !== 12) return 'Aadhaar number must be exactly 12 digits';
  // UIDAI never issues a number starting with 0 or 1
  if (/^[01]/.test(aadhaar)) return 'Aadhaar number cannot start with 0 or 1';
  if (/^(\d)\1{11}$/.test(aadhaar)) return 'Aadhaar number cannot be the same digit repeated';
  if (!isVerhoeffValid(aadhaar)) return 'Invalid Aadhaar number (checksum failed) — please re-check the digits';
  return true;
};

// 4th character is the PAN holder type; anything outside this set is not a real PAN.
const PAN_HOLDER_TYPES = 'ABCFGHJLPT';
const PAN_PATTERN = new RegExp(`^[A-Z]{3}[${PAN_HOLDER_TYPES}][A-Z][0-9]{4}[A-Z]$`);

// Returns an error message, or true when the PAN is well formed.
export const validatePAN = (value, { required = false } = {}) => {
  const pan = (value ?? '').toString().replace(/\s/g, '').toUpperCase();
  if (!pan) return required ? 'PAN number is required' : true;
  if (pan.length !== 10) return 'PAN number must be exactly 10 characters';
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    return 'PAN must be 5 letters, 4 digits, then 1 letter (e.g. ABCPA1234A)';
  }
  if (!PAN_HOLDER_TYPES.includes(pan[3])) {
    return `Invalid PAN — the 4th character must be one of ${PAN_HOLDER_TYPES.split('').join(', ')} (use P for an individual)`;
  }
  if (!PAN_PATTERN.test(pan)) return 'Invalid PAN number';
  return true;
};

// --- Email ---
// A single loose regex lets through things like "a..b@x.com", "a@-x.com" and
// "a@x..com", so the local part and each domain label are checked separately.
const EMAIL_LOCAL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const DOMAIN_LABEL = /^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?$/;

// Returns an error message, or true when the email address is well formed.
export const validateEmail = (value, { required = true } = {}) => {
  const email = (value ?? '').toString().trim();
  if (!email) return required ? 'Email is required' : true;
  if (/\s/.test(email)) return 'Email cannot contain spaces';
  if (email.length > 254) return 'Email is too long';

  const parts = email.split('@');
  if (parts.length !== 2) return 'Email must contain exactly one @ symbol';

  const [local, domain] = parts;
  if (!local) return 'Email is missing the part before @';
  if (local.length > 64) return 'The part before @ is too long';
  if (!EMAIL_LOCAL.test(local)) {
    return 'Invalid email — the part before @ cannot start or end with a dot, or contain two dots in a row';
  }

  if (!domain) return 'Email is missing the domain after @';
  const labels = domain.split('.');
  if (labels.length < 2) return 'Invalid email — the domain must include a dot (e.g. example.com)';
  if (labels.some((label) => !label)) return 'Invalid email — the domain cannot contain two dots in a row';
  if (labels.some((label) => label.length > 63 || !DOMAIN_LABEL.test(label))) {
    return 'Invalid email — the domain cannot start or end with a hyphen and may only use letters, digits and hyphens';
  }

  const tld = labels[labels.length - 1];
  if (!/^[A-Za-z]{2,63}$/.test(tld)) return 'Invalid email — the domain must end in a valid extension (e.g. .com)';

  return true;
};

export const employeeDetailsValidationSchema = {

  emp_id: {
    required: 'Employee ID is required',
    pattern: { value: /^[0-9]+$/, message: 'Employee ID must contain only digits' }
  },
  category: {
    required: 'Category is required',
    pattern: { value: /^(staff|workers)$/, message: 'Category must be either staff or workers' }
  },
  name: {
    required: 'Name is required',
    pattern: { value: /^[a-zA-Z\s]+$/, message: 'Invalid name' }
  },
  banking_name: {
    required: 'Account holder name is required',
    pattern: { value: /^[a-zA-Z\s]+$/, message: 'Invalid account holder name' }
  },
  bank_name: {
    required: 'Bank Name is required',
    pattern: { value: /^[a-zA-Z\s]+$/, message: 'Invalid Bank Name' }
  },
  registered_email: {
    validate: (value) => validateEmail(value, { required: true })
  },
  // Alternate contacts are optional — validated only when a value is entered.
  alternate_email: {
    validate: (value) => validateEmail(value, { required: false })
  },
  fathers_name: {
    required: 'Father’s name is required',
    pattern: { value: /^[a-zA-Z\s]+$/, message: 'Invalid father’s name' }
  },
  married_status: {
    pattern: { value: /^(true|false)$/, message: 'Married status must be true or false' }
  },
  spouse_name: {
    pattern: { value: /^[a-zA-Z\s]*$/, message: 'Invalid spouse name' }
  },
  aadhar_num: {
    validate: (value) => validateAadhaar(value, { required: true })
  },
  // PAN is optional — validated only when a value is actually entered.
  pan_num: {
    validate: (value) => validatePAN(value, { required: false })
  },
  zone_id: { required: 'Zone is required' },
  state_id: { required: 'State is required' },
  city_id: { required: 'City is required' },
  department_id: {
    required: 'Department Name is required',
    pattern: { value: /^[0-9]+$/, message: 'Department ID must be a number' }
  },
  designation_id: {
    required: 'Designation Name is required',
    pattern: { value: /^[0-9]+$/, message: 'Designation ID must be a number' }
  },
  role_id: {
    required: 'Role Name is required',
    pattern: { value: /^[0-9]+$/, message: 'Role ID must be a number' }
  },
  branch_id: {
    required: 'Branch Name is required',
    pattern: { value: /^[0-9]+$/, message: 'Branch ID must be a number' }
  },
  user_id: {
    required: 'User ID is required',
    pattern: { value: /^[a-zA-Z0-9_-]+$/, message: 'User ID must contain only letters, numbers, underscores, or hyphens' }
  },
  phone_number: {
    required: 'Phone number is required',
    minLength: { value: 10, message: 'Phone number must be 10 digits' },
    maxLength: { value: 10, message: 'Phone number must be 10 digits' },
    pattern: { value: /^[0-9]+$/, message: 'Phone number must contain only digits' }
  },
  alternate_mobile: {
    validate: (value) =>
      !value || /^[0-9]{10}$/.test(value) || 'Alternate mobile must be 10 digits'
  },
  account_number: {
    required: 'Account number is required',
    pattern: {
      value: /^[0-9]+$/,
      message: 'Account number must contain only digits'
    }
  },
  ifsc_code: {
    required: 'IFSC code is required',
    pattern: {
      value: /^[A-Z]{4}0[A-Z0-9]{6}$/,
      message: 'Invalid IFSC code format (e.g., SBIN0001234)'
    }
  },
  address: {
    required: 'Address is required',
    minLength: { value: 5, message: 'Address must be at least 5 characters' },
    maxLength: { value: 200, message: 'Address must be at most 200 characters' }
  },
  image_aadhar: {
    required: 'Aadhar image is required',
    pattern: { value: /\.(jpeg|jpg|png)$/, message: 'Only jpeg, jpg, png files are allowed' }
  },
  img_passbook_cheque: {
    required: 'Passbook image is required',
    pattern: { value: /\.(jpeg|jpg|png)$/, message: 'Only jpeg, jpg, png files are allowed' }
  },
  // Optional document
  img_highest_qualification: {
    pattern: { value: /\.(jpeg|jpg|png)$/, message: 'Only jpeg, jpg, png files are allowed' }
  },
  img_relieving_letter: {
    required: 'Relieving image is required',
    pattern: { value: /\.(jpeg|jpg|png)$/, message: 'Only jpeg, jpg, png files are allowed' }
  },
  img_experience_letter: {
    required: 'Experience image is required',
    pattern: { value: /\.(jpeg|jpg|png)$/, message: 'Only jpeg, jpg, png files are allowed' }
  },
  img_last_3_salary_slip: {
    required: 'Salary slip file is required',
    pattern: {
      value: /\.(pdf|jpeg|jpg|png)$/,
      message: 'Only PDF, jpeg, jpg, or png files are allowed'
    }
  },

  // Optional document
  image_pan: {
    pattern: { value: /\.(jpeg|jpg|png)$/, message: 'Only jpeg, jpg, png files are allowed' }
  },
  dob: {
    required: 'Date of Birth is required',
    pattern: { value: /^\d{4}-\d{2}-\d{2}$/, message: 'Date of Birth must be in YYYY-MM-DD format' },
    validate: (value) => {
      const today = new Date();
      const dob = new Date(value);
      let age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
        age--;
      }
      return age >= 18 || 'Employee must be at least 18 years old';
    }
  },
  doj: {
    required: 'Date of Joining is required',
    pattern: { value: /^\d{4}-\d{2}-\d{2}$/, message: 'Date of Joining must be in YYYY-MM-DD format' },
    validate: (value) => {
      const today = new Date();
      const doj = new Date(value);
      return doj <= today || 'Date of Joining cannot be in the future';
    }
  },
  activeYN: {
    required: 'Active status is required',
    pattern: { value: /^[YN]$/, message: 'Active status must be Y or N' }
  },
  is_pf_applicable: {
    pattern: { value: /^(true|false)$/, message: 'PF applicable must be true or false' }
  },
  is_esi_applicable: {
    pattern: { value: /^(true|false)$/, message: 'ESI applicable must be true or false' }
  },
  is_tds_applicable: {
    pattern: { value: /^(true|false)$/, message: 'TDS applicable must be true or false' }
  },
  is_old_employee: {
    pattern: { value: /^(true|false)$/, message: 'Old employee must be true or false' }
  }
};
