import mongoose from 'mongoose';

const { Schema } = mongoose;
const asset = { type: Schema.Types.ObjectId, ref: 'FileAsset', default: null };
const caseInsensitive = { unique: true, collation: { locale: 'en', strength: 2 } };

function build(name, fields) {
  const schema = new Schema(
    {
      ...fields,
      order: { type: Number, default: 0 },
      visible: { type: Boolean, default: true },
      isSample: { type: Boolean, default: false },
    },
    { timestamps: true },
  );
  schema.index({ order: 1 });
  return schema;
}

const skillSchema = build('Skill', {
  name: { type: String, required: true, trim: true },
  category: { type: String, default: 'Other', trim: true },
});
skillSchema.index({ name: 1 }, caseInsensitive);

const experienceSchema = build('Experience', {
  role: { type: String, required: true },
  company: { type: String, required: true },
  companyUrl: String,
  location: String,
  employmentType: String,
  startDate: { type: Date, required: true },
  endDate: Date,
  current: { type: Boolean, default: false },
  description: String,
  technologies: [String],
});

const educationSchema = build('Education', {
  degree: { type: String, required: true },
  institute: { type: String, required: true },
  field: String,
  startDate: Date,
  endDate: Date,
  current: { type: Boolean, default: false },
  cgpa: Number,
  marksObtained: Number,
  totalMarks: Number,
  description: String,
});

const serviceSchema = build('Service', {
  title: { type: String, required: true },
  description: String,
  icon: { type: String, default: 'code' },
  features: [String],
  image: asset,
});

const certificateSchema = build('Certificate', {
  title: { type: String, required: true },
  issuer: String,
  issueDate: Date,
  credentialUrl: String,
  image: asset,
});

const testimonialSchema = build('Testimonial', {
  name: { type: String, required: true },
  designation: String,
  company: String,
  message: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, default: 5 },
  avatar: asset,
});

const socialSchema = build('SocialLink', {
  platform: { type: String, required: true },
  label: String,
  url: { type: String, required: true },
});
socialSchema.index({ platform: 1 }, { unique: true });

export const Skill = mongoose.model('Skill', skillSchema);
export const Experience = mongoose.model('Experience', experienceSchema);
export const Education = mongoose.model('Education', educationSchema);
export const Service = mongoose.model('Service', serviceSchema);
export const Certificate = mongoose.model('Certificate', certificateSchema);
export const Testimonial = mongoose.model('Testimonial', testimonialSchema);
export const SocialLink = mongoose.model('SocialLink', socialSchema);
