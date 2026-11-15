const Group = require('../models/Group');

// Lấy nhóm của user hiện tại (hoặc null)
async function getUserGroup(user) {
  if (!user.group) return null;
  return Group.findById(user.group);
}

const isGroupAdmin = (group, user) => group && String(group.admin) === String(user._id);
const isMember = (group, userId) => group && group.members.some((m) => String(m) === String(userId));

// User có phải trưởng nhóm của nhóm mình không
async function isLeader(user) {
  return !!isGroupAdmin(await getUserGroup(user), user);
}

// Người tạo (createdBy) hoặc trưởng nhóm mới được sửa nội dung / xóa
async function isOwnerOrLeader(user, doc) {
  if (doc.createdBy && String(doc.createdBy._id || doc.createdBy) === String(user._id)) return true;
  return isLeader(user);
}

module.exports = { getUserGroup, isGroupAdmin, isMember, isLeader, isOwnerOrLeader };
