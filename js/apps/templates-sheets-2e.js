/* 500 more Sheets templates, part E: Technology (26), Science and Engineering (22), Analysis (24). */
(function () {
  'use strict';
  if (!K.tpl || !K.tpl.dsl) return;
  const S = K.tpl.dsl.sheet, $ = 'curd:2', P = 'pctd:1', N = 'num0', DC = 'dec:2', T = 'Technology', X = 'Science and Engineering', A = 'Analysis';

  /* ---------------- Technology (26) ---------------- */
  S(T, 'IT asset register', 'Every device and who has it', 'Asset tag|Type|Model|Serial|Assigned to|Bought|Cost[$^]|Warranty to', 'IT-001|Laptop|Pro 14|SN1001|Ana|2025-02-01|1450|2028-02-01');
  S(T, 'Software license tracker', 'Seats, cost and renewal', 'Software|Vendor|Seats[#^]|Used[#^]|Unused[#]=C-D|Cost per seat[$]|Yearly cost[$^]=C*F|Renews', 'Design Pro|Studio|20|16|||240|2026-09-01;Chat Suite|Chatly|50|50|||96|2026-05-15');
  S(T, 'Software defect board', 'Report and fix defects', 'ID|Title|Severity|Reported|Owner|Status|Fixed in', 'B-1|Login fails on mobile|High|2026-03-01|Ben|Open|;B-2|Typo on pricing|Low|2026-03-02|Ana|Done|1.4.2');
  S(T, 'Software release steps', 'Steps before shipping', 'Step|Owner|Done|Notes', 'Freeze code|Ben|Yes|;Run tests|Ana|Yes|;Update changelog|Cy|No|;Deploy|Ben|No|');
  S(T, 'Changelog', 'What changed in each version', 'Version|Date|Type|Change|Author', '1.4.2|2026-03-02|Fix|Typo on pricing|Ana');
  S(T, 'API route catalogue', 'Routes and what they do', 'Method|Path|Purpose|Auth|Owner|Status', 'GET|/users|List users|Token|Ben|Live;POST|/users|Create user|Token|Ben|Live');
  S(T, 'Server and host inventory', 'Hosts, roles and specs', 'Host|Role|OS|CPU[#]|RAM (GB)[#]|Disk (GB)[#]|Location', 'web-01|Web|Linux|4|16|200|London');
  S(T, 'Uptime log', 'Availability by month', 'Month|Minutes in month[#]|Downtime (min)[#]|Uptime[%]=(B-C)/B', 'Jan|44640|12;Feb|40320|0;Mar|44640|85');
  S(T, 'Incident log', 'Outages and fixes', 'Date|Service|Impact|Start|End|Minutes[#^]|Root cause|Fix', '2026-03-01|API|Slow|09:10|09:55|45|Cache|Cleared');
  S(T, 'Cloud cost tracker', 'Spend by service', 'Service|Jan[$^]|Feb[$^]|Mar[$^]|Total[$^]=B+C+D', 'Compute|3200|3400|3900;Storage|800|820|860;Network|450|470|600');
  S(T, 'Backup schedule', 'What is saved and when', 'System|Frequency|Last backup|Last test restore|Keep (days)[#]|Owner', 'Database|Daily|2026-03-04|2026-02-20|30|Ben');
  S(T, 'Access review', 'Who can reach what', 'User|System|Role|Granted|Last review|Still needed', 'Ana|Billing|Viewer|2025-04-01|2026-03-01|Yes');
  S(T, 'Password rotation tracker', 'Rotate shared secrets', 'System|Owner|Last changed|Interval (days)[#]|Next due', 'DB admin|Ben|2026-01-10|90|2026-04-10');
  S(T, 'Domain and SSL renewals', 'Never let one lapse', 'Domain|Registrar|Expires|SSL expires|Auto renew|Owner', 'example.test|Reg Co|2027-01-01|2026-08-01|Yes|Ben');
  S(T, 'Device checkout', 'Lend laptops and phones', 'Device|Borrower|Out|Due|Returned|Condition', 'Laptop 7|Cy|2026-03-02|2026-03-09||');
  S(T, 'Sprint story backlog', 'Stories and estimates', 'Story|Points[#^]|Owner|Status|Sprint[#]', 'Login screen|5|Ana|Doing|12;Export CSV|3|Ben|To do|12');
  S(T, 'Velocity tracker', 'Points delivered per sprint', 'Sprint[#]|Committed[#]|Done[#]|Rate[%]=C/B', '10|34|30;11|32|32;12|36|29', { side: [['Average velocity', '=AVERAGE({rng:C})', DC]] });
  S(T, 'QA test case grid', 'Cases and results', 'Case ID|Feature|Steps|Expected|Result|Tester', 'TC-1|Login|Enter valid details|Dashboard shows|Pass|Ana');
  S(T, 'Data dictionary', 'Fields and meaning', 'Table|Field|Type|Description|Example|Required', 'users|email|text|Sign-in address|a@x.test|Yes');
  S(T, 'Feature request votes', 'Rank ideas', 'Feature|Requested by|Votes[#^]|Effort (1-5)[#]|Score[.]=C/D', 'Dark mode|Support|42|2;Bulk export|Sales|27|4;SSO|IT|35|5');
  S(T, 'On-call log', 'Pages and responses', 'Date|Time|Alert|Responder|Minutes to respond[#]|Outcome', '2026-03-03|02:14|High CPU|Ben|6|Restarted');
  S(T, 'Tech debt register', 'Known shortcuts to repay', 'Item|Area|Impact|Effort|Priority|Owner', 'Old auth library|Backend|Security|Medium|High|Ben');
  S(T, 'Website page inventory', 'Pages, owners and status', 'URL|Title|Owner|Last updated|Traffic[#]|Action', '/pricing|Pricing|Ana|2026-01-15|8200|Keep');
  S(T, 'App store reviews', 'Ratings and themes', 'Date|Rating (1-5)[#~]|Theme|Review summary|Reply sent', '2026-03-02|2|Crashes|App closes on start|No');
  S(T, 'Network IP address plan', 'Addresses and devices', 'IP|Device|Type|Location|Assigned|Notes', '10.0.0.10|Printer|Static|Office|2025-01-12|');
  S(T, 'Project time vs estimate (dev)', 'Estimate accuracy', 'Task|Estimate (h)[.^]|Actual (h)[.^]|Variance (h)[.]=C-B|Variance[%]=D/B', 'API|16|22;UI|24|20;Tests|8|12');

  /* ---------------- Science and engineering (22) ---------------- */
  S(X, 'Lab notebook index', 'Find experiments again', 'Entry[#]|Date|Title|Purpose|Page|Result', '1|2026-03-02|Buffer test|Check pH|12|pH 7.1');
  S(X, 'Reagent inventory', 'What is on the shelf', 'Reagent|Formula|Amount[.]|Unit|Location|Expires|Hazard', 'Ethanol|C2H6O|2.5|L|Cabinet A|2027-05-01|Flammable');
  S(X, 'Experiment data log', 'Repeat trials', 'Trial[#]|Condition|Reading 1[.]|Reading 2[.]|Reading 3[.]|Mean[.]=(C+D+E)/3', '1|Control|4.1|4.0|4.2;2|Treated|5.6|5.8|5.5');
  S(X, 'Standard deviation calculator', 'Mean and spread of a sample', 'Value[.]', '4.2;4.5;3.9;4.8;4.1;4.4', { side: [['Mean', '=AVERAGE({rng:A})', DC], ['Sample std dev', '=STDEV({rng:A})', DC], ['Count', '=COUNT({rng:A})', N]] });
  S(X, 'Unit conversion table', 'Convert common units', 'Quantity|Value[.]|Factor[.]|Converted[.]=B*C|Unit', 'Miles to km|10|1.60934||km;Pounds to kg|150|0.45359||kg;Gallons to litres|5|3.78541||L');
  S(X, 'Dilution calculator', 'C1 V1 = C2 V2', 'Input|Value', 'Stock concentration (C1)|10;Wanted concentration (C2)|0.5;Final volume (V2, mL)|100;Stock to take (V1, mL)|=B5*B6/B4;Diluent (mL)|=B6-B7', { blank: 0, fmts: { 'B4:B8': DC } });
  S(X, 'Molarity calculator', 'Mass for a given solution', 'Input|Value', 'Molar mass (g/mol)|58.44;Volume (L)|0.5;Molarity (mol/L)|0.1;Mass needed (g)|=B4*B5*B6', { blank: 0, fmts: { 'B4:B7': DC } });
  S(X, 'Sample tracking', 'Where each sample is', 'Sample ID|Collected|Source|Stored at|Volume (mL)[.]|Tests done', 'S-001|2026-03-01|Site A|Freezer 2, shelf 3|5|Assay 1');
  S(X, 'Field observations', 'Species, counts and place', 'Date|Site|Species|Count[#^]|Weather|Notes', '2026-03-05|Wood A|Robin|6|Dry|');
  S(X, 'Weather station log', 'Daily conditions', 'Date|High (C)[.]|Low (C)[.]|Rain (mm)[.^]|Wind (km/h)[.]|Notes', '2026-03-02|12.5|4.2|0|14;2026-03-03|10.8|5.0|6.4|22');
  S(X, 'Beam load calculator', 'Simple span, point load', 'Input|Value', 'Span (m)|4;Point load (kN)|12;Max moment at centre (kN m)|=B5*B4/4;Reaction at each end (kN)|=B5/2', { blank: 0, fmts: { 'B4:B7': DC }, note: 'Basic check only. Always get a structural engineer to verify.' });
  S(X, 'Ohm law calculator', 'Voltage, current, resistance', 'Input|Value', 'Voltage (V)|12;Resistance (ohm)|240;Current (A)|=B4/B5;Power (W)|=B4*B6', { blank: 0, fmts: { 'B4:B7': DC } });
  S(X, 'Resistor combinations', 'Series and parallel totals', 'Resistor|Value (ohm)[.]', 'R1|100;R2|220;R3|330', { side: [['Series total', '=SUM({rng:B})', DC], ['Parallel total', '=1/(1/B4+1/B5+1/B6)', DC]], blank: 5 });
  S(X, 'Pipe flow estimate', 'Flow from pipe size and speed', 'Input|Value', 'Pipe diameter (m)|0.05;Velocity (m/s)|1.5;Area (m2)|=PI()*(B4/2)^2;Flow (m3/s)|=B6*B5;Flow (L/min)|=B7*60000', { blank: 0, fmts: { B4: 'dec:3', B5: DC, B6: 'dec:5', B7: 'dec:5', B8: DC } });
  S(X, 'Material cost estimate', 'Quantities and prices', 'Material|Unit|Qty[.]|Unit price[$]|Cost[$^]=C*D|Waste (%)[%]', 'Concrete|m3|12|130||0.05;Rebar|kg|800|1.1||0.03');
  S(X, 'Equipment specification list', 'Specs for each machine', 'Item|Make|Model|Rating|Power|Dimensions|Notes', 'Pump 1|FlowCo|P200|40 L/min|1.1 kW|40x30x25 cm|');
  S(X, 'Measurement uncertainty', 'Spread across repeat readings', 'Reading[.]', '9.98;10.02;10.01;9.97;10.03', { side: [['Mean', '=AVERAGE({rng:A})', 'dec:3'], ['Std dev', '=STDEV({rng:A})', 'dec:4'], ['Std error', '=STDEV({rng:A})/SQRT(COUNT({rng:A}))', 'dec:4']] });
  S(X, 'Linear fit calculator', 'Slope and intercept', 'x[.]|y[.]', '1|2.1;2|3.9;3|6.2;4|7.8;5|10.1', { side: [['Slope', '=SLOPE({rng:B},{rng:A})', 'dec:3'], ['Intercept', '=INTERCEPT({rng:B},{rng:A})', 'dec:3'], ['R squared', '=RSQ({rng:B},{rng:A})', 'dec:4']] });
  S(X, 'Project requirements matrix', 'Trace needs to tests', 'Req ID|Requirement|Priority|Test|Status|Owner', 'R-1|Max load 500 kg|High|T-4|Planned|Ben');
  S(X, 'Safety data sheet index', 'Hazards by chemical', 'Chemical|CAS no.|Hazard class|PPE|Storage|SDS location', 'Acetone|67-64-1|Flammable|Gloves, goggles|Cabinet A|Binder 2');
  S(X, 'Instrument booking', 'Share lab equipment', 'Instrument|Date|From|To|Booked by|Project', 'Microscope|2026-03-04|10:00|12:00|Ana|P-12');
  S(X, 'Grant budget tracker', 'Spend by category', 'Category|Awarded[$^]|Spent[$^]|Remaining[$^]=B-C|Used[%]=C/B', 'Staff|60000|28000;Equipment|15000|9800;Travel|5000|1200');

  /* ---------------- Analysis (24) ---------------- */
  S(A, 'Break-even units calculator', 'Units to cover costs', 'Input|Value', 'Fixed costs per month|8000;Price per unit|25;Variable cost per unit|11;Break-even units|=B4/(B5-B6);Break-even revenue|=B7*B5', { blank: 0, fmts: { B4: $, B5: $, B6: $, B7: N, B8: $ } });
  S(A, 'Sensitivity table (price vs volume)', 'Profit under different cases', 'Price[$]|Volume 800[$]=(A-11)*800|Volume 1000[$]=(A-11)*1000|Volume 1200[$]=(A-11)*1200', '20;22;24;26;28');
  S(A, 'Scenario comparison', 'Best, base and worst case', 'Measure|Worst[$]|Base[$]|Best[$]', 'Revenue|90000|120000|150000;Costs|85000|95000|105000;Profit|5000|25000|45000');
  S(A, 'Pros and cons scorecard', 'Weigh a decision', 'Factor|Weight[#]|Option A[#]|Option B[#]|A score[#]=B*C|B score[#]=B*D', 'Cost|5|3|4;Quality|4|5|3;Speed|3|2|5', { tot: { 4: 'sum', 5: 'sum' }, blank: 3 });
  S(A, 'SWOT grid', 'Strengths, weaknesses, opportunities, threats', 'Strengths|Weaknesses|Opportunities|Threats', 'Loyal customers|Small team|New market|New rival;Strong brand|Slow delivery|Partnerships|Rising costs', { blank: 6, w: [230, 230, 230, 230] });
  S(A, 'Priority matrix (impact vs effort)', 'Pick what to do first', 'Idea|Impact (1-5)[#]|Effort (1-5)[#]|Score[.]=B/C|Do=IF(D>=1.5,"Now",IF(D>=1,"Soon","Later"))', 'Fix checkout|5|2;New logo|2|4;Email series|4|2');
  S(A, 'Pareto analysis', 'The vital few causes', 'Cause|Count[#^]|Share[%]=B/SUM(B4:B15)', 'Late delivery|42;Wrong item|25;Damaged|18;Other|9', { blank: 6 });
  S(A, 'Cohort retention', 'Users still active by month', 'Cohort|Start[#]|Month 1[#]|Month 2[#]|Month 3[#]|Month 3 retention[%]=E/B', 'Jan|1000|620|480|410;Feb|1100|700|540|450;Mar|1250|810|620|520');
  S(A, 'Lifetime value per customer', 'Value over the relationship', 'Input|Value', 'Average order value|45;Orders per year|4;Years as customer|3;Gross margin|0.4;Lifetime value|=B4*B5*B6*B7', { blank: 0, fmts: { B4: $, B5: N, B6: N, B7: P, B8: $ } });
  S(A, 'Moving average', 'Smooth a noisy series', 'Period[#]|Value[.]|3-period average[.]', '1|10;2|12;3|11;4|14;5|13;6|16', { note: 'Fill the average column with =AVERAGE(B4:B6) and copy down.' });
  S(A, 'Year over year comparison', 'Growth by month', 'Month|This year[$^]|Last year[$^]|Change[$^]=B-C|Growth[%]=D/C', 'Jan|12000|10500;Feb|13200|11000;Mar|12800|12400');
  S(A, 'Forecast by growth rate', 'Project a number forward', 'Year[#]|Value[$]|Growth[%]', '1|100000|0.08;2|=B4*(1+C4)|0.08;3|=B5*(1+C5)|0.08;4|=B6*(1+C6)|0.08', { note: 'Each year grows from the one above. Change the rates in column C.' });
  S(A, 'Budget variance report', 'Plan against actual', 'Line|Budget[$^]|Actual[$^]|Variance[$^]=C-B|Variance[%]=D/B', 'Sales|120000|126000;Staff|70000|72500;Marketing|15000|13200');
  S(A, 'Rating comparison matrix', 'Score options on criteria', 'Option|Price[#]|Quality[#]|Support[#]|Total[#]=B+C+D', 'Vendor A|4|3|5;Vendor B|3|5|4;Vendor C|5|2|3');
  S(A, 'Survey Likert summary', 'Average by question', 'Question|Strongly disagree[#]|Disagree[#]|Neutral[#]|Agree[#]|Strongly agree[#]|Mean[.]=(B*1+C*2+D*3+E*4+F*5)/SUM(B:F)', 'Easy to use|2|4|10|30|22;Good value|4|8|14|24|16');
  S(A, 'NPS survey calculator', 'Promoters minus detractors', 'Input|Value', 'Promoters (9-10)|120;Passives (7-8)|80;Detractors (0-6)|40;Total|=B4+B5+B6;NPS|=(B4-B6)/B7*100', { blank: 0, fmts: { 'B4:B7': N, B8: DC } });
  S(A, 'Weighted scoring model', 'Rank projects', 'Project|Value (1-5)[#]|Risk (1-5)[#]|Cost (1-5)[#]|Score[.]=B*0.5-C*0.2-D*0.3', 'Alpha|5|2|3;Beta|3|1|1;Gamma|4|4|2');
  S(A, 'Decision tree values', 'Expected value of choices', 'Choice|Outcome|Probability[%]|Payoff[$]|Expected[$^]=C*D', 'Launch|Success|0.6|250000;Launch|Fail|0.4|-80000;Wait|Steady|1|40000');
  S(A, 'Correlation workbook', 'Compare two measures', 'Ad spend[$]|Sales[$]', '1000|9200;1500|10800;2000|12600;2500|13100;3000|15400', { side: [['Correlation', '=CORREL({rng:A},{rng:B})', 'dec:3'], ['Slope', '=SLOPE({rng:B},{rng:A})', 'dec:3']] });
  S(A, 'Pivot-ready sales table', 'Clean data for a pivot table', 'Date|Region|Rep|Product|Units[#]|Price[$]|Revenue[$^]=E*F', '2026-03-01|North|Ana|Lamp|12|29;2026-03-01|South|Ben|Lamp|8|29;2026-03-02|North|Cy|Desk|3|180');
  S(A, 'Inventory turnover', 'How fast stock sells', 'Input|Value', 'Cost of goods sold|480000;Opening stock|90000;Closing stock|110000;Average stock|=(B5+B6)/2;Turnover (times)|=B4/B7;Days in stock|=365/B8', { blank: 0, fmts: { 'B4:B7': $, B8: DC, B9: N } });
  S(A, 'Margin and markup calculator', 'Price from cost', 'Item|Cost[$]|Markup[%]|Price[$]=B*(1+C)|Margin[%]=(D-B)/D', 'Lamp|12|0.6;Desk|90|0.5;Chair|55|0.7');
  S(A, 'Sales call outcome log', 'Calls, results and next steps', 'Date|Prospect|Outcome|Next step|Follow up', '2026-03-02|Acme|Interested|Send quote|2026-03-06');
  S(A, 'Rule of 72 growth', 'Years to double', 'Rate[%]|Years to double[.]=72/(A*100)', '0.03;0.05;0.07;0.1;0.12');
})();
