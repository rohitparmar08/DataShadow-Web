export interface Preset {
  id: string;
  label: string;
  kind: 'form' | 'text';
  content: string;
}

const form = (fields: object[]) => JSON.stringify(fields, null, 2);

export const PRESETS: Preset[] = [
  {
    id: 'kyc',
    label: 'KYC form',
    kind: 'form',
    content: form([
      { name: 'full_name', label: 'Full name', autocomplete: 'name', sample: 'Meera Iyer' },
      { name: 'pan_no', label: 'PAN Number', autocomplete: 'off', sample: 'ABCPE1234F' },
      { name: 'aadhaar_no', label: 'Aadhaar', sample: '4821 3067 5129' },
      { name: 'dob', label: 'Date of birth', autocomplete: 'bday', sample: '1990-08-21' },
      { name: 'mobile_no', label: 'Mobile', autocomplete: 'tel', sample: '+91 90000 00009' },
      { name: 'email', label: 'Email', autocomplete: 'email', sample: 'meera@example.com' },
      { name: 'address', label: 'Address', autocomplete: 'street-address', sample: '12 Lake Road' },
      { name: 'pincode', label: 'PIN code', autocomplete: 'postal-code', sample: '600001' },
      { name: 'reference_no', label: 'Reference', sample: '639504182742' },
      { name: 'remarks', label: 'Remarks', sample: 'Second PAN on file: CMRPM7302L' },
    ]),
  },
  {
    id: 'hospital',
    label: 'Hospital intake form',
    kind: 'form',
    content: form([
      { name: 'patient_name', label: 'Patient name', sample: 'R. Kumar' },
      { name: 'blood_group', label: 'Blood group', sample: 'B+' },
      { name: 'height_cm', label: 'Height', sample: '170' },
      { name: 'weight_kg', label: 'Weight', sample: '72' },
      { name: 'diagnosis', label: 'Diagnosis', sample: 'Type 2 diabetes' },
      { name: 'current_medication', label: 'Medication', sample: 'Metformin' },
      { name: 'allergy', label: 'Allergies', sample: 'Penicillin' },
      { name: 'is_smoker', label: 'Tobacco use', sample: 'no' },
      {
        name: 'emergency_contact',
        label: 'Emergency contact',
        autocomplete: 'tel',
        sample: '9000000010',
      },
      {
        name: 'insurance_card',
        label: 'Card on file',
        autocomplete: 'cc-number',
        sample: '4111 1111 1111 1111',
      },
      { name: 'city', label: 'City', sample: 'Chennai' },
      { name: 'visit_reason', label: 'Visit type', sample: 'Follow-up' },
    ]),
  },
  {
    id: 'job',
    label: 'Job application',
    kind: 'form',
    content: form([
      { name: 'first_name', label: 'First name', autocomplete: 'given-name', sample: 'Anil' },
      { name: 'email', label: 'Email', autocomplete: 'email', sample: 'anil@example.com' },
      { name: 'phone', label: 'Phone', autocomplete: 'tel', sample: '9000000011' },
      { name: 'current_ctc', label: 'Current CTC (LPA)', sample: '14' },
      { name: 'expected_salary', label: 'Expected salary', sample: '18 LPA' },
      { name: 'notice_period', label: 'Notice period', sample: '30 days' },
      { name: 'salary_account_no', label: 'Salary account', sample: '50100123456789' },
      { name: 'ifsc', label: 'IFSC', sample: 'HDFC0001234' },
      { name: 'portfolio_url', label: 'Portfolio', sample: 'https://example.com/anil' },
      { name: 'consent', label: 'I agree to the terms', sample: 'yes' },
    ]),
  },
  {
    id: 'text',
    label: 'Free text',
    kind: 'text',
    content:
      'Hi, I am Meera (born 21/08/1990). PAN ABCPE1234F, Aadhaar 4821 3067 5129.\n' +
      'Call me on +91 90000 00009 or write to meera@example.com.\n' +
      'Salary goes to account 50100123456789, IFSC HDFC0001234. Card 4111 1111 1111 1111.\n' +
      'Home pincode 600001. Looking for a loan of 3 lakh for 24 months.',
  },
];
