const Category = require('../models/Category');
const Unit = require('../models/Unit');
const Log = require('../models/Log');
const User = require('../models/User');
const Food = require('../models/Food');
const Group = require('../models/Group');
const Notification = require('../models/Notification');
const { removeUserFromGroup } = require('../services/groupService');
const { ok, created, bad, notFound, forbidden, conflict } = require('../utils/response');
const v = require('../utils/validators');

const clean = (s) => (typeof s === 'string' ? s.trim() : '');

// ===== CATEGORY =====
exports.getCategories = async (req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  return ok(res, '00129', { categories });
};

exports.createCategory = async (req, res) => {
  const name = clean(req.body.name);
  if (!name) return bad(res, '00131');
  if (await Category.findOne({ name })) return conflict(res, '00132');
  const category = await Category.create({ name });
  return created(res, '00135', { category });
};

exports.editCategory = async (req, res) => {
  const oldName = clean(req.body.oldName);
  const newName = clean(req.body.newName);
  if (!oldName || !newName) return bad(res, '00136');
  if (oldName === newName) return bad(res, '00137');
  const category = await Category.findOne({ name: oldName });
  if (!category) return notFound(res, '00138');
  if (await Category.findOne({ name: newName })) return conflict(res, '00138x');
  category.name = newName;
  await category.save();
  return ok(res, '00141', { category });
};

exports.deleteCategory = async (req, res) => {
  const name = clean(req.body.name);
  if (!name) return bad(res, '00142');
  const category = await Category.findOne({ name });
  if (!category) return notFound(res, '00143');
  if (await Food.exists({ category: category._id })) return conflict(res, '00923');
  await category.deleteOne();
  return ok(res, '00146');
};

// ===== UNIT =====
exports.getUnits = async (req, res) => {
  const units = await Unit.find().sort({ name: 1 });
  return ok(res, '00110', { units });
};

exports.createUnit = async (req, res) => {
  const name = clean(req.body.unitName);
  if (!name) return bad(res, '00112');
  if (await Unit.findOne({ name })) return conflict(res, '00113');
  const unit = await Unit.create({ name });
  return created(res, '00116', { unit });
};

exports.editUnit = async (req, res) => {
  const oldName = clean(req.body.oldName);
  const newName = clean(req.body.newName);
  if (!oldName || !newName) return bad(res, '00117');
  if (oldName === newName) return bad(res, '00118');
  const unit = await Unit.findOne({ name: oldName });
  if (!unit) return notFound(res, '00119');
  if (await Unit.findOne({ name: newName })) return conflict(res, '00113');
  unit.name = newName;
  await unit.save();
  return ok(res, '00122', { unit });
};

exports.deleteUnit = async (req, res) => {
  const name = clean(req.body.unitName);
  if (!name) return bad(res, '00123');
  const unit = await Unit.findOne({ name });
  if (!unit) return notFound(res, '00125');
  if (await Food.exists({ unit: unit._id })) return conflict(res, '00924');
  await unit.deleteOne();
  return ok(res, '00128');
};

// ===== LOGS =====
exports.getLogs = async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const logs = await Log.find().sort({ createdAt: -1 }).limit(limit).populate('user', 'email name');
  return ok(res, '00109', { logs });
};

// ===== QUẢN LÝ TÀI KHOẢN (mở rộng) =====
exports.getUsers = async (req, res) => {
  const q = clean(req.query.q);
  const re = q ? new RegExp(v.escapeRegex(q), 'i') : null;
  const filter = re ? { $or: [{ email: re }, { name: re }, { username: re }] } : {};
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  return ok(res, '00904', { users: users.map((u) => u.toPublic()), total: await User.countDocuments() });
};

// Admin đang hoạt động (đăng nhập được và có quyền quản trị)
const isActiveAdmin = (u) => u.role === 'admin' && u.isActivated;
// Có phải admin đang hoạt động cuối cùng của hệ thống không
const isLastActiveAdmin = async (u) =>
  isActiveAdmin(u) && (await User.countDocuments({ role: 'admin', isActivated: true })) <= 1;

exports.updateUser = async (req, res) => {
  const { userId, isActivated, role } = req.body;
  if (!v.isObjectId(String(userId))) return bad(res, '00023');
  if (role !== undefined && !['user', 'admin'].includes(role)) return bad(res, '00025');
  const user = await User.findById(userId);
  if (!user) return notFound(res, '00052');

  const nextActivated = isActivated !== undefined ? isActivated === true || isActivated === 'true' : user.isActivated;
  const nextRole = role !== undefined ? role : user.role;
  // Thay đổi làm tài khoản mất quyền quản trị (bị khóa hoặc bị hạ quyền)
  const losesAdmin = isActiveAdmin(user) && !(nextRole === 'admin' && nextActivated);
  if (losesAdmin && String(user._id) === String(req.user._id)) return forbidden(res, '00925');
  if (losesAdmin && (await isLastActiveAdmin(user))) return conflict(res, '00926');

  user.isActivated = nextActivated;
  user.role = nextRole;
  await user.save();
  return ok(res, '00905', { user: user.toPublic() });
};

exports.deleteUserById = async (req, res) => {
  const { userId } = req.body;
  if (!v.isObjectId(String(userId))) return bad(res, '00023');
  if (String(userId) === String(req.user._id)) return forbidden(res, '00925');
  const user = await User.findById(userId);
  if (!user) return notFound(res, '00052');
  if (await isLastActiveAdmin(user)) return conflict(res, '00926');
  await removeUserFromGroup(user);
  await Notification.deleteMany({ user: user._id });
  await user.deleteOne();
  return ok(res, '00906');
};

// Số liệu tổng quan hệ thống cho trang admin
exports.overview = async (req, res) => {
  const [users, groups, foods, categories, units] = await Promise.all([
    User.countDocuments(), Group.countDocuments(), Food.countDocuments(),
    Category.countDocuments(), Unit.countDocuments(),
  ]);
  return ok(res, '00902', { users, groups, foods, categories, units });
};
