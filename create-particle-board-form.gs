/**
 * Creates the Particle Board Market Research Google Form
 * Run this in Google Apps Script (script.google.com)
 */
function createParticleBoardForm() {
  const form = FormApp.create('Particle Board Market Research Survey');
  form.setDescription('Market research survey for Particle Board category awareness, brand perception, and adoption drivers.');
  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);
  form.setShowLinkToRespondAgain(true);

  // --- Q1: Category Awareness ---
  const q1 = form.addMultipleChoiceItem();
  q1.setTitle('Q1. Category Awareness')
    .setHelpText('Before this survey, how familiar were you with Particle Board as an engineered wood panel used in furniture and interior applications?')
    .setChoices([
      q1.createChoice('A. Very familiar'),
      q1.createChoice('B. Familiar, understand its applications'),
      q1.createChoice('C. Have heard of it, but know little about it'),
      q1.createChoice('D. Not aware of the category')
    ])
    .setRequired(true);

  // --- Q2: Unaided Brand Recall ---
  form.addTextItem()
    .setTitle('Q2. Unaided Brand Recall - First Brand')
    .setHelpText('Which Particle Board brand comes to your mind first? (Type "None" if no brand comes to mind)')
    .setRequired(true);

  form.addTextItem()
    .setTitle('Q2. Unaided Brand Recall - Second Brand')
    .setHelpText('Which is the second Particle Board brand that comes to mind? (Type "None" if no second brand)')
    .setRequired(true);

  // --- Q3: Aided Brand Awareness ---
  const brands = ['CenturySPB', 'Action TESA', 'Greenpanel'];
  brands.forEach(brand => {
    const q3 = form.addMultipleChoiceItem();
    q3.setTitle(`Q3. Aided Brand Awareness - ${brand}`)
      .setHelpText(`Have you heard of or are you familiar with ${brand}?`)
      .setChoices([
        q3.createChoice('Familiar with the brand'),
        q3.createChoice('Have heard the name'),
        q3.createChoice('Never heard of it')
      ])
      .setRequired(true);
  });

  form.addTextItem()
    .setTitle('Q3. Aided Brand Awareness - Other')
    .setHelpText('Any other Particle Board brand you are familiar with? (Specify brand and awareness level)')
    .setRequired(false);

  // --- Q4: Category Adoption ---
  const q4 = form.addMultipleChoiceItem();
  q4.setTitle('Q4. Category Adoption')
    .setHelpText('Have you specified or used Particle Board in your projects?')
    .setRequired(true);

  // --- SECTION: Q4a Applications (shown for A, B, C) ---
  const q4aSection = form.addPageBreakItem();
  q4aSection.setTitle('Q4a. Applications')
    .setHelpText('In which applications have you used Particle Board? Select all that apply.');

  const q4aCheck = form.addCheckboxItem();
  q4aCheck.setTitle('Applications')
    .setChoices([
      q4aCheck.createChoice('Modular kitchens'),
      q4aCheck.createChoice('Wardrobes and bedroom furniture'),
      q4aCheck.createChoice('Office furniture'),
      q4aCheck.createChoice('Living room furniture'),
      q4aCheck.createChoice('Retail/commercial interiors'),
      q4aCheck.createChoice('Other')
    ])
    .setRequired(false);

  form.addTextItem()
    .setTitle('Other Application (Specify)')
    .setHelpText('If you selected "Other" above, please specify the application.')
    .setRequired(false);

  // --- SECTION: Q5/Q6/Q7 (shown for D, and after Q4a) ---
  const mainSection = form.addPageBreakItem();
  mainSection.setTitle('Category Drivers, Barriers & Consideration');

  // --- Q5: Category Drivers ---
  const q5 = form.addCheckboxItem();
  q5.setTitle('Q5. Category Drivers')
    .setHelpText('What are the TWO most important factors that drive the choice of Particle Board in your projects? Select exactly two.')
    .setChoices([
      q5.createChoice('A. Lower material cost'),
      q5.createChoice('B. Product performance and durability'),
      q5.createChoice('C. Smooth surface for laminates'),
      q5.createChoice('D. Suitability for factory-made/modular furniture'),
      q5.createChoice('E. Availability and ease of procurement'),
      q5.createChoice('F. Dealer/fabricator recommendation'),
      q5.createChoice('G. Client preference'),
      q5.createChoice('H. Other')
    ])
    .setRequired(true)
    .setValidation(FormApp.createCheckboxValidation()
      .setHelpText('Please select exactly two options.')
      .requireSelectExactly(2)
      .build());

  form.addTextItem()
    .setTitle('Q5. Other Driver (Specify)')
    .setHelpText('If you selected "Other" above, please specify.')
    .setRequired(false);

  // --- Q6: Adoption Barriers ---
  const q6 = form.addCheckboxItem();
  q6.setTitle('Q6. Adoption Barriers')
    .setHelpText('What are the TWO biggest reasons that prevent you from specifying or using Particle Board more frequently? Select exactly two.')
    .setChoices([
      q6.createChoice('A. Concerns about strength and durability'),
      q6.createChoice('B. Concerns about moisture resistance'),
      q6.createChoice('C. Concerns about screw-holding capacity'),
      q6.createChoice('D. Preference for plywood'),
      q6.createChoice('E. Lack of product knowledge'),
      q6.createChoice('F. Client resistance'),
      q6.createChoice('G. Dealer/fabricator recommendation'),
      q6.createChoice('H. Price advantage is not compelling enough'),
      q6.createChoice('I. Availability'),
      q6.createChoice('J. No significant barriers')
    ])
    .setRequired(true)
    .setValidation(FormApp.createCheckboxValidation()
      .setHelpText('Please select exactly two options.')
      .requireSelectExactly(2)
      .build());

  // --- Q7: CenturySPB Consideration ---
  const q7 = form.addMultipleChoiceItem();
  q7.setTitle('Q7. CenturySPB Consideration')
    .setHelpText('Would you consider evaluating CenturySPB for your future projects?')
    .setChoices([
      q7.createChoice('A. Definitely'),
      q7.createChoice('B. Probably'),
      q7.createChoice('C. Would like to understand the product better'),
      q7.createChoice('D. Unlikely')
    ])
    .setRequired(true);

  // Wire up Q4 choices cleanly directly via references
  q4.setChoices([
    q4.createChoice('A. Regularly', q4aSection),
    q4.createChoice('B. Occasionally', q4aSection),
    q4.createChoice('C. Have used it earlier but not currently', q4aSection),
    q4.createChoice('D. Never used it', mainSection)
  ]);

  // --- Settings ---
  form.setConfirmationMessage('Thank you for completing the Particle Board Market Research Survey! Your responses have been recorded.');
  form.setAllowResponseEdits(true);
  form.setAcceptingResponses(true);

  const publishedUrl = form.getPublishedUrl();
  const editUrl = form.getEditUrl();

  Logger.log('Form created successfully!');
  Logger.log('Published URL (for respondents): ' + publishedUrl);
  Logger.log('Edit URL (for you): ' + editUrl);

  return {
    formId: form.getId(),
    publishedUrl: publishedUrl,
    editUrl: editUrl
  };
}
