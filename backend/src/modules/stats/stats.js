import mongoose from 'mongoose';
import { zonedDate } from '../../utils/dates.js';
import { logger } from '../../utils/logger.js';

const schema = new mongoose.Schema({
  date: { type: String, required: true, unique: true },
  projectViews: { type: Number, default: 0 },
  resumeDownloads: { type: Number, default: 0 },
  messages: { type: Number, default: 0 },
});

export const DailyStat = mongoose.model('DailyStat', schema);

export async function bumpStat(field) {
  try {
    await DailyStat.updateOne({ date: zonedDate().iso }, { $inc: { [field]: 1 } }, { upsert: true });
  } catch (error) {
    logger.warn('Could not record statistic:', error.message);
  }
}

/** Last `days` days, oldest first, with zeros for quiet days. */
export async function dailySeries(days = 14) {
  const dates = Array.from(
    { length: days },
    (_, index) => zonedDate(new Date(Date.now() - (days - 1 - index) * 86400000)).iso,
  );
  const rows = await DailyStat.find({ date: { $in: dates } }).lean();
  const byDate = new Map(rows.map((row) => [row.date, row]));

  return dates.map((date) => ({
    date,
    projectViews: byDate.get(date)?.projectViews ?? 0,
    resumeDownloads: byDate.get(date)?.resumeDownloads ?? 0,
    messages: byDate.get(date)?.messages ?? 0,
  }));
}
