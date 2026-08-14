const fs = require('fs');
const path = require('path');

const files = [
  'src/pages/PayrollSettings/General/Accommodation/Dialog/AddEditAccommodation.tsx',
  'src/pages/PayrollSettings/General/Bank/Dialog/AddEditBank.tsx',
  'src/pages/PayrollSettings/General/BloodGroup/Dialog/AddEditBloodGroup.tsx',
  'src/pages/PayrollSettings/General/Department/Dialog/AddEditDepartment.tsx',
  'src/pages/PayrollSettings/General/Designation/Dialog/AddEditDesignation.tsx',
  'src/pages/PayrollSettings/General/Division/Dialog/AddEditDivision.tsx',
  'src/pages/PayrollSettings/General/KycCategory/Dialog/AddEditKycCategory.tsx',
  'src/pages/PayrollSettings/General/Language/Dialog/AddEditLanguage.tsx',
  'src/pages/PayrollSettings/General/Location/Country/Dialog/AddEditCountry.tsx',
  'src/pages/PayrollSettings/General/Location/District/Dialog/AddEditDistrict.tsx',
  'src/pages/PayrollSettings/General/Location/State/Dialog/AddEditState.tsx',
  'src/pages/PayrollSettings/General/Nationality/Dialog/AddEditNationality.tsx',
  'src/pages/PayrollSettings/General/PreviousEmployer/Dialog/AddEditPreviousEmployer.tsx',
  'src/pages/PayrollSettings/General/Recommendation/Dialog/AddEditRecommendation.tsx',
  'src/pages/PayrollSettings/General/Religion/Dialog/AddEditReligion.tsx',
  'src/pages/PayrollSettings/General/Skills/Dialog/AddEditSkills.tsx',
  'src/pages/PayrollSettings/General/Universities/EducationalInstitution/Dialog/AddEditInstitution.tsx',
  'src/pages/PayrollSettings/General/Universities/University/Dialog/AddEditUniversities.tsx',
  'src/pages/PayrollSettings/GradeMaster/Machine/Dialog/AddEditMachine.tsx',
  'src/pages/PayrollSettings/GradeMaster/RequiredManPower/Dialog/AddEditRequiredManPower.tsx',
  'src/pages/PayrollSettings/Salary/AttendanceReward/Dialog/AddEditAttendanceReward.tsx',
  'src/pages/PayrollSettings/Salary/BenefitsNorms/Dialog/AddEditBenefitsNorm.tsx',
  'src/pages/PayrollSettings/Salary/FoodDeduction/Dialog/AddEditFoodDeduction.tsx',
  'src/pages/PayrollSettings/Salary/RateMultiplier/Dialog/AddEditRateMultiplier.tsx',
  'src/pages/PayrollSettings/Salary/Variable/Dialogs/AddEditVariableModal.tsx'
];

files.forEach(file => {
  if (!fs.existsSync(file)) {
    console.log("Not found:", file);
    return;
  }
  let content = fs.readFileSync(file, 'utf8');

  if (!content.includes('toProperCase')) {
    let relPath = path.relative(path.dirname(file), 'src/utils/stringUtils').replace(/\\/g, '/');
    if (!relPath.startsWith('.')) relPath = './' + relPath;
    
    // Using simple replace for the import statement
    content = content.replace(/(import React.*?;\r?\n)/, `$1import { toProperCase } from "${relPath}";\n`);

    let parts = content.split('<Form.Item');
    for (let i = 1; i < parts.length; i++) {
        let part = parts[i];
        let closingIndex = part.indexOf('>');
        let innerContent = part.substring(closingIndex);
        let tagContent = part.substring(0, closingIndex);
        
        let shouldNormalize = false;
        if (innerContent.includes('<Input ') && !innerContent.includes('type="number"')) {
            shouldNormalize = true;
        } else if (innerContent.includes('<Input.TextArea') || innerContent.includes('<TextArea')) {
            shouldNormalize = true;
        }

        if (shouldNormalize) {
            // Make sure the Form.Item actually has a name
            if (tagContent.includes('name=')) {
                if (!tagContent.includes('normalize=')) {
                    tagContent += '\n                    normalize={toProperCase}';
                }
            }
        }
        parts[i] = tagContent + innerContent;
    }
    content = parts.join('<Form.Item');
    
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated ' + file);
  }
});
