import sys

file_path = r'C:\Users\ADMIN\Documents\ashok\ashok_payroll_client\src\pages\Employee\ViewEditEmployee\Dialog\Tabs\SalaryDetailsTab.tsx'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update the variable calculations
old_calcs = '''  const basicSalary = Number(assignment?.basicSalary) || 0;
  const variables = assignment?.variables || [];
  const totalVariables = variables.reduce((sum: number, v: any) => sum + (Number(v.amount) || 0), 0);
  const grossSalary = Number(assignment?.grossSalary) || (basicSalary + totalVariables);
  const netSalary = Number(assignment?.netSalary) || grossSalary;
  const annualCtc = Number(assignment?.ctc) || (grossSalary * 12);
  const hasSalary = !!assignment && (basicSalary > 0 || variables.length > 0 || grossSalary > 0);'''

new_calcs = '''  const basicSalary = Number(assignment?.basicSalary) || 0;
  const variables = assignment?.variables || [];
  
  const daComponent = variables.find((v: any) => v.variableName && v.variableName.toUpperCase() === "DA");
  const daAmount = daComponent ? (Number(daComponent.amount) || 0) : 0;
  const basicPlusDa = basicSalary + daAmount;
  
  const remainingVariables = variables.filter((v: any) => !v.variableName || v.variableName.toUpperCase() !== "DA");
  const totalAllowances = remainingVariables.reduce((sum: number, v: any) => sum + (Number(v.amount) || 0), 0);
  
  const grossSalary = basicPlusDa + totalAllowances;
  const netSalary = Number(assignment?.netSalary) || grossSalary;
  const annualCtc = grossSalary * 12;
  const hasSalary = !!assignment && (basicSalary > 0 || variables.length > 0 || grossSalary > 0);'''

content = content.replace(old_calcs, new_calcs)

# 2. Update Metric Cards
old_cards = '''      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Basic Salary</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>?{basicSalary.toLocaleString()}</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>/ month</Text>
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Allowances / Variables</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>?{totalVariables.toLocaleString()}</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>/ month</Text>
          </div>
        </Col>'''

new_cards = '''      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Basic + DA</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>?{basicPlusDa.toLocaleString()}</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>Basic: ?{basicSalary.toLocaleString()} + DA: ?{daAmount.toLocaleString()}</Text>
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Allowances</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>?{totalAllowances.toLocaleString()}</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>/ month</Text>
          </div>
        </Col>'''

content = content.replace(old_cards, new_cards)

# 3. Update Breakdown
old_breakdown = '''          <div style={{ marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0" }}>
              <Text strong>Basic Salary</Text>
              <Text strong>?{basicSalary.toLocaleString()}</Text>
            </div>

            {variables.map((v: any, idx: number) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #f1f5f9" }}>'''

new_breakdown = '''          <div style={{ marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0" }}>
              <Text strong>Basic + DA (Basic: ?{basicSalary.toLocaleString()} + DA: ?{daAmount.toLocaleString()})</Text>
              <Text strong>?{basicPlusDa.toLocaleString()}</Text>
            </div>

            {remainingVariables.map((v: any, idx: number) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #f1f5f9" }}>'''

content = content.replace(old_breakdown, new_breakdown)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print('Success')
