import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid activity input'), { status: 400 });
  }

  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || typeof type !== 'string'
    || type.trim().length === 0
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
    || !mongoose.isValidObjectId(userId)
    || !mongoose.isValidObjectId(teamId)
  ) {
    throw Object.assign(new Error('Invalid activity input'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) {
    throw Object.assign(new Error('Activity references a missing user or team'), { status: 404 });
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid team input'), { status: 400 });
  }

  const { name, mascot, members } = input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (
    typeof name !== 'string'
    || name.trim().length === 0
    || typeof mascot !== 'string'
    || mascot.trim().length === 0
  ) {
    throw Object.assign(new Error('Invalid team input'), { status: 400 });
  }

  if (members !== undefined && !Array.isArray(members)) {
    throw Object.assign(new Error('Invalid team input'), { status: 400 });
  }

  const memberIds = (members ?? []) as unknown[];
  if (
    memberIds.some((memberId) => typeof memberId !== 'string' || !mongoose.isValidObjectId(memberId))
  ) {
    throw Object.assign(new Error('Invalid team input'), { status: 400 });
  }

  const validMemberIds = memberIds as string[];
  const foundMembers = await User.find({
    _id: { $in: validMemberIds },
  }).select('_id').lean();
  if (foundMembers.length !== new Set(validMemberIds).size) {
    throw Object.assign(new Error('Team references a missing member'), { status: 404 });
  }

  const team = await Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: validMemberIds,
  });

  if (validMemberIds.length > 0) {
    await User.updateMany(
      { _id: { $in: validMemberIds } },
      { $set: { team: team._id } },
    );
  }

  return team;
}

export async function getLeaderboard() {
  const entries = await Activity.aggregate([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
    { $sort: { totalPoints: -1 } },
  ]);

  const teams = await Team.find({
    _id: { $in: entries.map((entry) => entry._id) },
  }).lean();
  const teamNames = new Map(
    teams.map((team) => [team._id.toString(), team.name]),
  );

  return entries.map((entry, index) => ({
    teamName: teamNames.get(entry._id.toString()) ?? '',
    totalPoints: entry.totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  if (typeof userEmail !== 'string' || userEmail.trim().length === 0) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const activities = await Activity.find({ user: user._id }).lean();
  const activityTypes = new Set(
    activities.map((activity) => activity.type.toLowerCase()),
  );
  const focus = activityTypes.has('strength')
    ? 'strength'
    : activityTypes.has('run') || activityTypes.has('cycle') || user.fitnessGoal === 'endurance'
      ? 'endurance'
      : user.fitnessGoal;

  const workouts = await Workout.find().lean();
  const matched = workouts
    .filter((workout) => workout.focus.toLowerCase() === focus.toLowerCase())
    .map((workout) => ({
      ...workout,
      reason: `Matches your ${Array.from(activityTypes).join(' or ')} activity pattern and ${focus} focus.`,
    }));

  if (matched.length > 0) {
    return matched;
  }

  return workouts.map((workout) => ({
    ...workout,
    reason: `Matches your ${focus} activity focus.`,
  }));
}

export { User };
