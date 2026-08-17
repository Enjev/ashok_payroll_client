// Shared English -> Tamil label dictionary for the Employee Profile screen and PDF export.
// Add new entries here so both render paths (ViewEmployee.tsx on-screen view and PDF export)
// stay in sync automatically.
const EMPLOYEE_PROFILE_TA: Record<string, string> = {
  // Section titles
  "Basic Information": "அடிப்படை தகவல்",
  "Job Information": "பணி தகவல்",
  "Contact Information": "தொடர்பு தகவல்",
  "Fitness & Health": "உடல் தகுதி & ஆரோக்கியம்",
  "Benefits": "பலன்கள்",
  "Education & Experience": "கல்வி & அனுபவம்",
  "Education": "கல்வி",
  "Experience": "அனுபவம்",
  "Bank Accounts": "வங்கிக் கணக்குகள்",
  "ID Proof / KYC": "அடையாள சான்று / KYC",
  "ID Proof": "அடையாள சான்று",
  "Family Information": "குடும்ப தகவல்",
  "Family": "குடும்பம்",
  "Address": "முகவரி",
  "Reporting Manager": "அறிக்கை மேலாளர்",

  // Basic Information
  "First Name": "முதற் பெயர்",
  "Middle Name": "நடுப் பெயர்",
  "Last Name": "கடைசி பெயர்",
  "Date of Birth": "பிறந்த தேதி",
  "Gender": "பாலினம்",
  "Nationality": "தேசியம்",
  "Mother Tongue": "தாய்மொழி",
  "Marital Status": "திருமண நிலை",
  "Email": "மின்னஞ்சல்",
  "Mobile": "கைபேசி எண்",
  "Residence Email": "வீட்டு மின்னஞ்சல்",
  "Residence Mobile": "வீட்டு கைபேசி எண்",
  "Religion": "மதம்",
  "Recommendation": "பரிந்துரை",
  "Role": "பணி பங்கு",

  // Job Information
  "Employee Status": "பணியாளர் நிலை",
  "Date of Joining": "பணியில் சேர்ந்த தேதி",
  "Department": "துறை",
  "Designation": "பதவி",
  "Branch": "கிளை",
  "Division": "பிரிவு",
  "Accommodation": "தங்குமிட வசதி",
  "Salary Category": "சம்பள வகை",
  "Week Off": "வார விடுமுறை",
  "Employee No": "பணியாளர் எண்",
  "Employee ID": "பணியாளர் எண்",
  "Name": "பெயர்",

  // Contact Information / Address
  "Address Line": "முகவரி வரி",
  "City/Town": "நகரம்/ஊர்",
  "State": "மாநிலம்",
  "District": "மாவட்டம்",
  "Country": "நாடு",
  "Current Address": "தற்போதைய முகவரி",
  "Permanent Address": "நிரந்தர முகவரி",
  "Mobile Number": "கைபேசி எண்",
  "Street Name / House No": "தெரு பெயர் / வீட்டு எண்",
  "Town/Postal": "ஊர்/அஞ்சல் குறியீடு",

  // Fitness & Health
  "Blood Group": "இரத்தப் பிரிவு",
  "Height": "உயரம்",
  "Height (cm)": "உயரம் (செ.மீ)",
  "Weight": "எடை",
  "Weight (kg)": "எடை (கி.கி)",
  "Physical Challenge": "உடல் ஊனம்",
  "ID Mark 1": "அடையாளக் குறி 1",
  "ID Mark 2": "அடையாளக் குறி 2",
  "Handicap Category": "ஊனப் பிரிவு",

  // Benefits
  "PF No": "PF எண்",
  "PF Eligible": "PF தகுதி",
  "ESI No": "ESI எண்",
  "ESI Eligible": "ESI தகுதி",
  "UAN No": "UAN எண்",
  "UHID": "UHID",
  "UH ID No": "UHID எண்",
  "Voluntary PF %": "தன்னார்வ PF %",
  "Residence": "வசிப்பிடம்",
  "Travel": "பயணம்",
  "Food": "உணவு",

  // Education
  "Qualification": "கல்வித் தகுதி",
  "Institution": "கல்வி நிறுவனம்",
  "University/Board": "பல்கலைக்கழகம்/வாரியம்",
  "Rank/Score": "தரம்/மதிப்பெண்",
  "Year of Pass": "தேர்ச்சி பெற்ற ஆண்டு",
  "Year": "ஆண்டு",

  // Experience
  "Previous Employer/Company": "முந்தைய நிறுவனம்",
  "Period": "காலம்",
  "Salary": "சம்பளம்",
  "Responsibility": "பொறுப்பு",
  "Skills": "திறமைகள்",

  // Bank Accounts
  "Bank Name": "வங்கியின் பெயர்",
  "IFSC Code": "IFSC குறியீடு",
  "Account Number": "கணக்கு எண்",
  "Account No": "கணக்கு எண்",
  "Status": "நிலை",
  "Name in Bank": "வங்கியில் உள்ள பெயர்",
  "Account Type": "கணக்கு வகை",

  // ID Proof / KYC
  "KYC Type": "KYC வகை",
  "Name on KYC": "KYC-இல் உள்ள பெயர்",
  "KYC Number": "KYC எண்",
  "Expiry Date": "காலாவதி தேதி",

  // Family
  "Member Name": "உறுப்பினர் பெயர்",
  "Relationship": "உறவுமுறை",
  "DOB": "பிறந்த தேதி",
  "Occupation": "தொழில்",
  "Heirship Status": "வாரிசு நிலை",
  "Heirship %": "வாரிசு %",

  // PDF-only captions
  "EMPLOYEE PROFILE": "பணியாளர் விவரக்குறிப்பு",
  "BANK PASSBOOKS": "வங்கி பாஸ்புக்குகள்",
  "KYC DOCUMENTS": "KYC ஆவணங்கள்",
  "Passbook / Cheque": "பாஸ்புக் / காசோலை",
  "Front Side": "முன் பக்கம்",
  "Back Side": "பின் பக்கம்",
  "No Image Available": "படம் இல்லை",
  "FAMILY PHOTOS": "குடும்ப புகைப்படங்கள்",
  "FAMILY PHOTO": "குடும்ப புகைப்படம்",
};

/**
 * Returns "English\nதமிழ்" for a known label (English kept first line, Tamil second),
 * or the English text unchanged if no translation is registered.
 * Consumers render the embedded "\n" as a line break (CSS white-space: pre-line on
 * screen; jsPDF/autotable already treats "\n" as a line break for wrapped text).
 */
export const bi = (en: string): string => {
  const ta = EMPLOYEE_PROFILE_TA[en];
  return ta ? `${en}\n${ta}` : en;
};

export default EMPLOYEE_PROFILE_TA;
