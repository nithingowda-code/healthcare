const symptomAliases = {
  fever: ['fever', 'temperature', 'hot body'],
  cough: ['cough', 'coughing', 'dry cough'],
  sore_throat: ['sore throat', 'throat pain', 'throat irritation'],
  runny_nose: ['runny nose', 'blocked nose', 'stuffy nose', 'nasal congestion'],
  headache: ['headache', 'head ache', 'migraine', 'head pain'],
  body_ache: ['body ache', 'body pain', 'aches'],
  fatigue: ['fatigue', 'tiredness', 'weakness'],
  nausea: ['nausea', 'queasy', 'feeling sick'],
  vomiting: ['vomiting', 'throwing up', 'puking'],
  diarrhea: ['diarrhea', 'loose motion', 'loose stools'],
  stomach_pain: ['stomach pain', 'abdominal pain', 'belly pain'],
  dizziness: ['dizziness', 'lightheaded', 'faint'],
  rash: ['rash', 'skin rash', 'itchy rash'],
  urinary_burning: ['burning urination', 'pain while urinating'],
  dehydration: ['dehydration', 'dry mouth', 'little urine'],
  high_fever: ['high fever', 'very high fever', 'fever 103'],
  severe_pain: ['severe pain', 'sharp pain', 'intense pain'],
  shortness_breath: ['shortness of breath', 'breathless', 'breathlessness', 'trouble breathing'],
  chest_pain: ['chest pain', 'tightness in chest', 'pressure in chest'],
  seizure: ['seizure', 'fits', 'convulsion'],
  unconsciousness: ['unconsciousness', 'passed out', 'fainted'],
  blood_vomiting: ['vomiting blood', 'blood vomiting'],
  severe_bleeding: ['severe bleeding', 'heavy bleeding', 'uncontrolled bleeding'],
  stroke_symptoms: ['slurred speech', 'face droop', 'one sided weakness', 'stroke'],
  pregnancy_bleeding: ['pregnancy bleeding'],
  confusion: ['confusion', 'disoriented'],
}

const symptomWeights = {
  fever: 18,
  cough: 8,
  sore_throat: 8,
  runny_nose: 5,
  headache: 12,
  body_ache: 12,
  fatigue: 10,
  nausea: 12,
  vomiting: 20,
  diarrhea: 18,
  stomach_pain: 16,
  dizziness: 14,
  rash: 12,
  urinary_burning: 14,
  dehydration: 28,
  high_fever: 32,
  severe_pain: 34,
  shortness_breath: 88,
  chest_pain: 95,
  seizure: 100,
  unconsciousness: 100,
  blood_vomiting: 100,
  severe_bleeding: 100,
  stroke_symptoms: 100,
  pregnancy_bleeding: 100,
  confusion: 85,
}

const emergencyKeywords = [
  'chest pain',
  'breathlessness',
  'shortness of breath',
  'trouble breathing',
  'seizure',
  'unconsciousness',
  'passed out',
  'blood vomiting',
  'vomiting blood',
  'severe bleeding',
  'stroke',
  'slurred speech',
]

function normalize(value = '') {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function detectSymptomScores(text) {
  const normalized = normalize(text)
  const matched = []
  Object.entries(symptomAliases).forEach(([symptom, aliases]) => {
    if (aliases.some((alias) => normalized.includes(alias))) {
      matched.push(symptom)
    }
  })
  return [...new Set(matched)]
}

function detectEmergency(text) {
  const normalized = normalize(text)
  return emergencyKeywords.filter((keyword) => normalized.includes(keyword))
}

function scoreSymptoms(symptoms, age, durationText = '') {
  let score = symptoms.reduce((total, symptom) => total + (symptomWeights[symptom] || 6), 0)
  if (age >= 65) score += 10
  else if (age <= 5) score += 8
  else if (age >= 45) score += 4

  const duration = normalize(durationText)
  if (duration.includes('week') || duration.includes('month')) score += 10
  else if (duration.includes('day') || duration.includes('yesterday')) score += 2

  return Math.min(100, score)
}

function severityFromScore(score) {
  if (score >= 90) return 'emergency'
  if (score >= 70) return 'high'
  if (score >= 35) return 'moderate'
  return 'low'
}

function pickFollowUp(symptoms, severity, emergencyHits) {
  if (severity === 'emergency' || emergencyHits.length) return ''
  const symptomSet = new Set(symptoms)
  if (symptomSet.has('vomiting') || symptomSet.has('diarrhea') || symptomSet.has('dehydration')) {
    return 'Are you able to drink fluids and keep them down?'
  }
  if (symptomSet.has('shortness_breath') || symptomSet.has('chest_pain')) {
    return 'Is the breathing problem getting worse or happening at rest?'
  }
  if (symptomSet.has('fever') || symptomSet.has('high_fever')) {
    return 'How high is the fever and how many days has it been present?'
  }
  return 'How long have you had these symptoms, and are they getting worse?'
}

function recommendationsFor(severity, symptoms, emergencyHits) {
  const symptomSet = new Set(symptoms)
  if (severity === 'emergency' || emergencyHits.length) {
    return [
      'Call emergency services now.',
      'Do not wait for an appointment.',
      'Have someone stay with the patient if possible.',
    ]
  }
  if (severity === 'high') {
    return [
      'Visit a doctor or urgent clinic the same day.',
      'Track breathing, fever, and pain changes closely.',
      'Seek escalation quickly if symptoms worsen.',
    ]
  }
  if (severity === 'moderate') {
    return [
      'Book a clinic visit within 24 to 48 hours.',
      'Hydrate and rest while you monitor symptoms.',
      'Return to triage if new warning signs appear.',
    ]
  }
  const extras = []
  if (symptomSet.has('cough') || symptomSet.has('sore_throat')) extras.push('Wear a mask around others if you are coughing.')
  if (symptomSet.has('vomiting') || symptomSet.has('diarrhea')) extras.push('Sip oral rehydration solution if you can.')
  return ['Rest and monitor at home for now.', 'Use simple care and return if symptoms change.', ...extras].slice(0, 3)
}

function precautionsFor(symptoms, severity) {
  const symptomSet = new Set(symptoms)
  const tips = []
  if (severity === 'low') tips.push('Rest, hydrate well, and monitor symptoms for 24 hours.')
  if (severity === 'moderate') tips.push('Arrange a clinic visit within 24 to 48 hours.')
  if (severity === 'high') tips.push('Seek same-day medical care and avoid driving yourself if weak.')
  if (severity === 'emergency') tips.push('Call emergency services immediately.')
  if (symptomSet.has('fever') || symptomSet.has('high_fever')) tips.push('Check temperature and rest in a cool, ventilated room.')
  if (symptomSet.has('vomiting') || symptomSet.has('diarrhea') || symptomSet.has('dehydration')) tips.push('Take small sips of ORS or clean fluids if tolerated.')
  if (symptomSet.has('wound_infection')) tips.push('Keep the wound clean and avoid squeezing it.')
  return tips.slice(0, 4)
}

function assistantMessage(severity, followUpQuestion) {
  if (severity === 'emergency') return 'Emergency warning signs were detected. Please seek immediate medical help.'
  if (severity === 'high') {
    return followUpQuestion
      ? `This looks high risk. Please answer: ${followUpQuestion}`
      : 'This looks high risk. A same-day medical check is recommended.'
  }
  if (severity === 'moderate') {
    return followUpQuestion
      ? `This looks moderate. Please answer: ${followUpQuestion}`
      : 'This looks moderate. A clinic review within 24 to 48 hours is sensible.'
  }
  return 'This currently looks low risk. Keep monitoring and share any new warning signs.'
}

export function analyzeLocally({ message = '', age = 0, durationText = '' }) {
  const extractedSymptoms = detectSymptomScores(message)
  const emergencyHits = detectEmergency(message)
  const score = scoreSymptoms(extractedSymptoms, age, durationText)
  let severity = severityFromScore(score)
  if (emergencyHits.length) severity = 'emergency'
  const followUpQuestion = pickFollowUp(extractedSymptoms, severity, emergencyHits)
  const recommendations = recommendationsFor(severity, extractedSymptoms, emergencyHits)
  const precautions = precautionsFor(extractedSymptoms, severity)
  const assistant_message = assistantMessage(severity, followUpQuestion)
  return {
    severity,
    score: severity === 'emergency' ? Math.max(score, 95) : score,
    confidence: Math.min(100, score + 12),
    extractedSymptoms,
    emergencyHits,
    followUpQuestion,
    follow_up_question: followUpQuestion,
    recommendations,
    precautions,
    assistantMessage: assistant_message,
    assistant_message,
    needsMoreInfo: severity !== 'emergency' && extractedSymptoms.length < 4,
    needs_more_info: severity !== 'emergency' && extractedSymptoms.length < 4,
  }
}
