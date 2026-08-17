// Shared English -> {Tamil, Hindi} label dictionary for the Employee Profile screen and PDF export.
// Add new entries here so every render path stays in sync automatically.
export type ExportLang = "ta" | "hi";

const TRANSLATIONS: Record<string, { ta: string; hi: string }> = {
  // Section titles
  "Basic Information": { ta: "அடிப்படை தகவல்", hi: "मूल जानकारी" },
  "Job Information": { ta: "பணி தகவல்", hi: "कार्य जानकारी" },
  "Contact Information": { ta: "தொடர்பு தகவல்", hi: "संपर्क जानकारी" },
  "Fitness & Health": { ta: "உடல் தகுதி & ஆரோக்கியம்", hi: "स्वास्थ्य एवं तंदुरुस्ती" },
  "Benefits": { ta: "பலன்கள்", hi: "लाभ" },
  "Education & Experience": { ta: "கல்வி & அனுபவம்", hi: "शिक्षा एवं अनुभव" },
  "Education": { ta: "கல்வி", hi: "शिक्षा" },
  "Experience": { ta: "அனுபவம்", hi: "अनुभव" },
  "Bank Accounts": { ta: "வங்கிக் கணக்குகள்", hi: "बैंक खाते" },
  "ID Proof / KYC": { ta: "அடையாள சான்று / KYC", hi: "पहचान प्रमाण / KYC" },
  "ID Proof": { ta: "அடையாள சான்று", hi: "पहचान प्रमाण" },
  "Family Information": { ta: "குடும்ப தகவல்", hi: "परिवार की जानकारी" },
  "Family": { ta: "குடும்பம்", hi: "परिवार" },
  "Address": { ta: "முகவரி", hi: "पता" },
  "Reporting Manager": { ta: "அறிக்கை மேலாளர்", hi: "रिपोर्टिंग मैनेजर" },

  // Basic Information
  "First Name": { ta: "முதற் பெயர்", hi: "पहला नाम" },
  "Middle Name": { ta: "நடுப் பெயர்", hi: "मध्य नाम" },
  "Last Name": { ta: "கடைசி பெயர்", hi: "अंतिम नाम" },
  "Date of Birth": { ta: "பிறந்த தேதி", hi: "जन्म तिथि" },
  "Gender": { ta: "பாலினம்", hi: "लिंग" },
  "Nationality": { ta: "தேசியம்", hi: "राष्ट्रीयता" },
  "Mother Tongue": { ta: "தாய்மொழி", hi: "मातृभाषा" },
  "Marital Status": { ta: "திருமண நிலை", hi: "वैवाहिक स्थिति" },
  "Email": { ta: "மின்னஞ்சல்", hi: "ईमेल" },
  "Mobile": { ta: "கைபேசி எண்", hi: "मोबाइल नंबर" },
  "Residence Email": { ta: "வீட்டு மின்னஞ்சல்", hi: "आवासीय ईमेल" },
  "Residence Mobile": { ta: "வீட்டு கைபேசி எண்", hi: "आवासीय मोबाइल नंबर" },
  "Religion": { ta: "மதம்", hi: "धर्म" },
  "Recommendation": { ta: "பரிந்துரை", hi: "सिफारिश" },
  "Role": { ta: "பணி பங்கு", hi: "भूमिका" },

  // Job Information
  "Employee Status": { ta: "பணியாளர் நிலை", hi: "कर्मचारी स्थिति" },
  "Date of Joining": { ta: "பணியில் சேர்ந்த தேதி", hi: "नियुक्ति तिथि" },
  "Department": { ta: "துறை", hi: "विभाग" },
  "Designation": { ta: "பதவி", hi: "पदनाम" },
  "Branch": { ta: "கிளை", hi: "शाखा" },
  "Division": { ta: "பிரிவு", hi: "प्रभाग" },
  "Accommodation": { ta: "தங்குமிட வசதி", hi: "आवास सुविधा" },
  "Salary Category": { ta: "சம்பள வகை", hi: "वेतन श्रेणी" },
  "Week Off": { ta: "வார விடுமுறை", hi: "साप्ताहिक अवकाश" },
  "Employee No": { ta: "பணியாளர் எண்", hi: "कर्मचारी संख्या" },
  "Employee ID": { ta: "பணியாளர் எண்", hi: "कर्मचारी संख्या" },
  "Name": { ta: "பெயர்", hi: "नाम" },

  // Contact Information / Address
  "Address Line": { ta: "முகவரி வரி", hi: "पता पंक्ति" },
  "City/Town": { ta: "நகரம்/ஊர்", hi: "शहर/नगर" },
  "State": { ta: "மாநிலம்", hi: "राज्य" },
  "District": { ta: "மாவட்டம்", hi: "जिला" },
  "Country": { ta: "நாடு", hi: "देश" },
  "Current Address": { ta: "தற்போதைய முகவரி", hi: "वर्तमान पता" },
  "Permanent Address": { ta: "நிரந்தர முகவரி", hi: "स्थायी पता" },
  "Mobile Number": { ta: "கைபேசி எண்", hi: "मोबाइल नंबर" },
  "Street Name / House No": { ta: "தெரு பெயர் / வீட்டு எண்", hi: "गली का नाम / मकान नंबर" },
  "Town/Postal": { ta: "ஊர்/அஞ்சல் குறியீடு", hi: "नगर/डाक कोड" },

  // Fitness & Health
  "Blood Group": { ta: "இரத்தப் பிரிவு", hi: "रक्त समूह" },
  "Height": { ta: "உயரம்", hi: "ऊँचाई" },
  "Height (cm)": { ta: "உயரம் (செ.மீ)", hi: "ऊँचाई (सेमी)" },
  "Weight": { ta: "எடை", hi: "वज़न" },
  "Weight (kg)": { ta: "எடை (கி.கி)", hi: "वज़न (किग्रा)" },
  "Physical Challenge": { ta: "உடல் ஊனம்", hi: "शारीरिक अक्षमता" },
  "ID Mark 1": { ta: "அடையாளக் குறி 1", hi: "पहचान चिह्न 1" },
  "ID Mark 2": { ta: "அடையாளக் குறி 2", hi: "पहचान चिह्न 2" },
  "Handicap Category": { ta: "ஊனப் பிரிவு", hi: "विकलांगता श्रेणी" },

  // Benefits
  "PF No": { ta: "PF எண்", hi: "PF संख्या" },
  "PF Eligible": { ta: "PF தகுதி", hi: "PF पात्रता" },
  "ESI No": { ta: "ESI எண்", hi: "ESI संख्या" },
  "ESI Eligible": { ta: "ESI தகுதி", hi: "ESI पात्रता" },
  "UAN No": { ta: "UAN எண்", hi: "UAN संख्या" },
  "UHID": { ta: "UHID", hi: "UHID" },
  "UH ID No": { ta: "UHID எண்", hi: "UHID संख्या" },
  "Voluntary PF %": { ta: "தன்னார்வ PF %", hi: "स्वैच्छिक PF %" },
  "Residence": { ta: "வசிப்பிடம்", hi: "निवास" },
  "Travel": { ta: "பயணம்", hi: "यात्रा" },
  "Food": { ta: "உணவு", hi: "भोजन" },

  // Education
  "Qualification": { ta: "கல்வித் தகுதி", hi: "शैक्षणिक योग्यता" },
  "Institution": { ta: "கல்வி நிறுவனம்", hi: "संस्थान" },
  "University/Board": { ta: "பல்கலைக்கழகம்/வாரியம்", hi: "विश्वविद्यालय/बोर्ड" },
  "Rank/Score": { ta: "தரம்/மதிப்பெண்", hi: "रैंक/अंक" },
  "Year of Pass": { ta: "தேர்ச்சி பெற்ற ஆண்டு", hi: "उत्तीर्ण वर्ष" },
  "Year": { ta: "ஆண்டு", hi: "वर्ष" },

  // Experience
  "Previous Employer/Company": { ta: "முந்தைய நிறுவனம்", hi: "पूर्व नियोक्ता/कंपनी" },
  "Period": { ta: "காலம்", hi: "अवधि" },
  "Salary": { ta: "சம்பளம்", hi: "वेतन" },
  "Responsibility": { ta: "பொறுப்பு", hi: "जिम्मेदारी" },
  "Skills": { ta: "திறமைகள்", hi: "कौशल" },

  // Bank Accounts
  "Bank Name": { ta: "வங்கியின் பெயர்", hi: "बैंक का नाम" },
  "IFSC Code": { ta: "IFSC குறியீடு", hi: "IFSC कोड" },
  "Account Number": { ta: "கணக்கு எண்", hi: "खाता संख्या" },
  "Account No": { ta: "கணக்கு எண்", hi: "खाता संख्या" },
  "Status": { ta: "நிலை", hi: "स्थिति" },
  "Name in Bank": { ta: "வங்கியில் உள்ள பெயர்", hi: "बैंक में नाम" },
  "Account Type": { ta: "கணக்கு வகை", hi: "खाता प्रकार" },

  // ID Proof / KYC
  "KYC Type": { ta: "KYC வகை", hi: "KYC प्रकार" },
  "Name on KYC": { ta: "KYC-இல் உள்ள பெயர்", hi: "KYC पर नाम" },
  "KYC Number": { ta: "KYC எண்", hi: "KYC संख्या" },
  "Expiry Date": { ta: "காலாவதி தேதி", hi: "समाप्ति तिथि" },

  // Family
  "Member Name": { ta: "உறுப்பினர் பெயர்", hi: "सदस्य का नाम" },
  "Relationship": { ta: "உறவுமுறை", hi: "संबंध" },
  "DOB": { ta: "பிறந்த தேதி", hi: "जन्म तिथि" },
  "Occupation": { ta: "தொழில்", hi: "व्यवसाय" },
  "Heirship Status": { ta: "வாரிசு நிலை", hi: "उत्तराधिकार स्थिति" },
  "Heirship %": { ta: "வாரிசு %", hi: "उत्तराधिकार %" },

  // PDF-only captions
  "EMPLOYEE PROFILE": { ta: "பணியாளர் விவரக்குறிப்பு", hi: "कर्मचारी प्रोफ़ाइल" },
  "BANK PASSBOOKS": { ta: "வங்கி பாஸ்புக்குகள்", hi: "बैंक पासबुक" },
  "KYC DOCUMENTS": { ta: "KYC ஆவணங்கள்", hi: "KYC दस्तावेज़" },
  "Passbook / Cheque": { ta: "பாஸ்புக் / காசோலை", hi: "पासबुक / चेक" },
  "Front Side": { ta: "முன் பக்கம்", hi: "आगे का भाग" },
  "Back Side": { ta: "பின் பக்கம்", hi: "पीछे का भाग" },
  "No Image Available": { ta: "படம் இல்லை", hi: "कोई छवि उपलब्ध नहीं" },
  "FAMILY PHOTOS": { ta: "குடும்ப புகைப்படங்கள்", hi: "परिवार की तस्वीरें" },
  "FAMILY PHOTO": { ta: "குடும்ப புகைப்படம்", hi: "परिवार की तस्वीर" },
};

/** Plain lookup — returns the translated string for a label in the given language, or undefined. */
export const getTranslation = (en: string, lang: ExportLang): string | undefined => TRANSLATIONS[en]?.[lang];

/**
 * Returns "English\nதமிழ்" for a known label (English kept first line, Tamil second),
 * or the English text unchanged if no translation is registered. Used by the on-screen
 * Employee Details view, which renders "\n" as a line break via CSS white-space: pre-line.
 */
export const bi = (en: string): string => {
  const ta = TRANSLATIONS[en]?.ta;
  return ta ? `${en}\n${ta}` : en;
};

export default TRANSLATIONS;
