// Dọn dữ liệu của nhóm và gỡ thành viên khỏi nhóm, dùng chung cho rời nhóm, xóa tài khoản
const Group = require('../models/Group');
const Food = require('../models/Food');
const FridgeItem = require('../models/FridgeItem');
const ShoppingList = require('../models/ShoppingList');
const Task = require('../models/Task');
const MealPlan = require('../models/MealPlan');
const Recipe = require('../models/Recipe');
const Activity = require('../models/Activity');

// Xóa toàn bộ dữ liệu thuộc về nhóm (không xóa bản ghi Group)
async function deleteGroupData(groupId) {
  const lists = await ShoppingList.find({ group: groupId }).select('_id');
  await Task.deleteMany({ list: { $in: lists.map((l) => l._id) } });
  await Promise.all([
    ShoppingList.deleteMany({ group: groupId }),
    Food.deleteMany({ group: groupId }),
    FridgeItem.deleteMany({ group: groupId }),
    MealPlan.deleteMany({ group: groupId }),
    Recipe.deleteMany({ group: groupId }),
    Activity.deleteMany({ group: groupId }),
  ]);
}

// Gỡ user khỏi nhóm hiện tại của họ:
// - trưởng nhóm rời đi thì chuyển quyền cho members[0];
// - nhóm trống thì xóa dữ liệu nhóm và chính nhóm;
// - nhóm còn người thì danh sách mua sắm do user tạo / được giao chuyển cho trưởng nhóm.
async function removeUserFromGroup(user) {
  if (user.group) {
    const group = await Group.findById(user.group);
    if (group) {
      group.members = group.members.filter((m) => String(m) !== String(user._id));
      if (!group.members.length) {
        await deleteGroupData(group._id);
        await group.deleteOne();
      } else {
        if (String(group.admin) === String(user._id)) group.admin = group.members[0];
        await group.save();
        await Promise.all([
          ShoppingList.updateMany({ group: group._id, assignedTo: user._id }, { assignedTo: group.admin }),
          ShoppingList.updateMany({ group: group._id, belongsTo: user._id }, { belongsTo: group.admin }),
        ]);
      }
    }
  }
  user.group = null;
  await user.save();
}

module.exports = { deleteGroupData, removeUserFromGroup };
