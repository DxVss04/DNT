# SƠ ĐỒ USE CASE – HỆ THỐNG "ĐI CHỢ TIỆN LỢI"

## 1. Giới thiệu

**Đi chợ tiện lợi** là ứng dụng đa nền tảng (Android, iOS, Web) giúp một gia đình (nhóm) cùng quản lý thực phẩm, tủ lạnh, danh sách đi chợ, kế hoạch bữa ăn và công thức nấu ăn. Hệ thống gồm:

| Thành phần | Công nghệ | Vai trò |
|---|---|---|
| `backend/` | Node.js, Express, MongoDB (Mongoose), JWT, Socket.IO | REST API tại `/it4788/...`, realtime, job nhắc hạn dùng, trợ lý AI |
| `mobile/` | React Native (Expo), React Navigation, Axios | Giao diện người dùng (app di động và web) |

**Phạm vi phân tích:** toàn bộ mã nguồn trong `backend/src` (routes, middleware, controllers, services, jobs, models, utils) và `mobile/src` (api, context, navigation, screens). Mỗi Use Case dưới đây được truy vết tới route API, hàm controller và màn hình tương ứng. Các cơ chế thuần kỹ thuật (làm mới token, ghi log request, giới hạn tần suất, sự kiện socket) không được mô hình hóa thành Use Case mà được ghi chú ở mục 7.

**Quy ước phân quyền rút ra từ code:**

- `middleware/auth.js`: `auth` (bắt buộc đăng nhập, tài khoản phải `isActivated`), `adminOnly` (`user.role === 'admin'`).
- Quyền trưởng nhóm được kiểm tra trong controller: `String(group.admin) === String(user._id)` (`groupController`, `shoppingController`, `mealController`, `foodController.canEdit`, `recipeController` qua `utils/groupHelper.isOwnerOrLeader`).
- Quy tắc "người tạo hoặc trưởng nhóm" áp dụng cho sửa/xóa **thực phẩm** (`foodController.canEdit`) và sửa nội dung/xóa **công thức** (`groupHelper.isOwnerOrLeader`).
- Ngày (đầu ngày, cuối ngày) khi lọc kế hoạch bữa ăn và thống kê được tính theo **giờ Việt Nam (UTC+7)**, không phụ thuộc múi giờ máy chủ (`utils/date.js`).
- Hầu hết chức năng nghiệp vụ yêu cầu người dùng **đã thuộc một nhóm** (`if (!req.user.group) return bad(...)`).

---

## 2. Danh sách Actor

### 2.1. Actor chính

| Actor ID | Tên Actor | Mô tả vai trò | Căn cứ xác định trong source code |
|---|---|---|---|
| A01 | Khách | Người chưa đăng nhập: đăng ký, xác minh email, đăng nhập | Các route không có middleware `auth`: `POST /user`, `/user/login`, `/user/verify-email`, `/user/send-verification-code` (`routes/index.js`); stack `Login/Register/Verify` khi chưa có token (`navigation/AppNavigator.js`) |
| A02 | Người dùng (Thành viên nhóm) | Người đã đăng nhập; khi thuộc nhóm gia đình thì dùng chung thực phẩm, tủ lạnh, công thức, xem danh sách mua sắm và lịch bữa ăn của nhóm | Middleware `auth` (`middleware/auth.js`); `User.group` (`models/User.js`); kiểm tra `req.user.group` trong các controller |
| A03 | Trưởng nhóm | Người tạo nhóm (`Group.admin`). Kế thừa A02, thêm quyền quản lý thành viên, danh sách mua sắm, kế hoạch bữa ăn; sửa/xóa mọi thực phẩm và mọi công thức của nhóm | `groupController.createGroup` gán `admin: user._id`; kiểm tra `isAdminOf` / `isGroupAdmin` trong `groupController`, `shoppingController`, `mealController`, `foodController.canEdit`, `groupHelper.isOwnerOrLeader` (dùng trong `recipeController`); `group.isAdmin` trong `GroupScreen.js`, `RecipeDetailScreen.js` |
| A04 | Quản trị viên hệ thống | Tài khoản `role = 'admin'`. Kế thừa A02, thêm quyền quản trị danh mục, đơn vị tính, tài khoản, nhật ký | `adminOnly` (`middleware/auth.js`); nhóm route `/admin/*`; `AdminScreen.js`; mục "Quản trị hệ thống" chỉ hiện khi `user.role === 'admin'` (`ProfileScreen.js`) |
| A05 | Bộ hẹn giờ hệ thống | Tác nhân thời gian, kích hoạt quét thực phẩm sắp hết hạn mỗi giờ | `jobs/expiryReminder.js` (`setInterval(tick, 60*60*1000)`), khởi động trong `server.js` (`reminder.start()`) |

### 2.2. Actor phụ (hệ thống bên ngoài)

| Actor ID | Tên Actor | Mô tả vai trò | Căn cứ xác định trong source code |
|---|---|---|---|
| A06 | Dịch vụ Email (SMTP) | Gửi mã xác thực tài khoản qua email | `utils/mailer.js` (nodemailer, biến `SMTP_HOST/SMTP_USER/SMTP_PASS`) |
| A07 | Dịch vụ Expo Push | Chuyển thông báo đẩy tới thiết bị đã đóng app | `utils/push.js` (gọi `https://exp.host/--/api/v2/push/send`), dùng trong `utils/notify.js` |
| A08 | Anthropic Claude API | Mô hình ngôn ngữ sinh câu trả lời cho trợ lý AI "Bếp Nhỏ" | `services/chatbot.js` (`@anthropic-ai/sdk`, `messages.stream`), `controllers/chatController.js` |

### 2.3. Quan hệ kế thừa giữa các Actor

- **Trưởng nhóm → Người dùng**: trưởng nhóm là một thành viên của nhóm (`members` luôn chứa `admin`), có mọi quyền của thành viên.
- **Quản trị viên hệ thống → Người dùng**: admin đăng nhập qua cùng luồng `auth`, mọi route nghiệp vụ chỉ yêu cầu `auth` nên admin dùng được như người dùng thường.

> Vai trò "người được phân công" của một danh sách mua sắm (`ShoppingList.assignedTo`) **không** được tách thành Actor riêng vì đó là điều kiện trên dữ liệu (bất kỳ thành viên nào), không phải một vai trò tài khoản. Điều kiện này được ghi tại UC34.

---

## 3. Danh sách Use Case

Đường dẫn API đều có tiền tố `/it4788`. Controller nằm trong `backend/src/controllers/`, màn hình nằm trong `mobile/src/screens/`.

### 3.1. Phân hệ Tài khoản & Xác thực

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC01 | Đăng ký tài khoản | A01 | Nhập email, mật khẩu, tên; kiểm tra định dạng, trùng email; tạo tài khoản chưa xác minh và gửi mã xác thực | `POST /user` → `userController.register`; `auth/RegisterScreen.js` |
| UC02 | Xác minh email | A01 | Nhập mã 6 số (hiệu lực 15 phút) kèm `confirmToken`; xác minh thành công thì đăng nhập luôn. Nhập sai tối đa 5 lần: lần thứ 5 mã bị hủy (mã lỗi `00922`), phải gửi lại mã mới | `POST /user/verify-email` → `userController.verifyEmail` (`MAX_VERIFY_ATTEMPTS`, `User.verificationAttempts`); `auth/VerifyScreen.js` |
| UC03 | Gửi mã xác thực | A01, A06 | Sinh mã ngẫu nhiên mới (`crypto.randomInt`), lưu hạn dùng, đặt lại bộ đếm nhập sai, gửi email (chế độ dev: trả mã về màn hình) | `POST /user/send-verification-code` → `userController.sendCode`, `issueCode`; `utils/mailer.js`; nút "Gửi lại" trong `VerifyScreen.js` |
| UC04 | Đăng nhập | A01 | Đăng nhập bằng email/mật khẩu. Kiểm tra mật khẩu trước: email không tồn tại và sai mật khẩu đều trả chung một lỗi (`00045`) để không lộ email đã đăng ký. Đúng mật khẩu mới xét tiếp: chặn tài khoản bị khóa; tài khoản chưa xác minh được chuyển sang xác minh | `POST /user/login` → `userController.login` (`DUMMY_HASH`); `auth/LoginScreen.js`; `context/AuthContext.js` |
| UC05 | Đăng xuất | A02 | Hủy refresh token và push token của thiết bị | `POST /user/logout` → `userController.logout`; `AuthContext.js` |
| UC06 | Xem thông tin cá nhân | A02 | Xem hồ sơ: tên, email, username, ảnh, vai trò | `GET /user` → `userController.getUser`; `profile/ProfileScreen.js` |
| UC07 | Cập nhật hồ sơ cá nhân | A02 | Sửa tên, username (duy nhất), giới tính, ngày sinh, ngôn ngữ, ảnh đại diện | `PUT /user` (multipart) → `userController.editUser`; `middleware/upload.js`; `profile/EditProfileScreen.js` |
| UC08 | Đổi mật khẩu | A02 | Nhập mật khẩu cũ và mới; mật khẩu mới phải khác mật khẩu cũ | `POST /user/change-password` → `userController.changePassword`; `profile/ChangePasswordScreen.js` |
| UC09 | Xóa tài khoản | A02 | Tự xóa tài khoản; tự rời nhóm: trưởng nhóm thì chuyển quyền cho thành viên kế tiếp, danh sách mua sắm do mình tạo/được giao chuyển cho trưởng nhóm, nhóm trống thì xóa nhóm cùng toàn bộ dữ liệu của nhóm; xóa thông báo của mình | `DELETE /user` → `userController.deleteUser`; `services/groupService.js` (`removeUserFromGroup`); `ProfileScreen.js` |

### 3.2. Phân hệ Nhóm gia đình

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC10 | Tạo nhóm gia đình | A02 | Người chưa thuộc nhóm tạo nhóm mới và trở thành trưởng nhóm | `POST /user/group` → `groupController.createGroup`; `group/GroupScreen.js` |
| UC11 | Xem thành viên nhóm | A02 | Xem trưởng nhóm và danh sách thành viên | `GET /user/group` → `groupController.getMembers`; `GroupScreen.js` |
| UC12 | Rời nhóm | A02 | Rời khỏi nhóm; trưởng nhóm chỉ được rời khi không còn thành viên khác; danh sách mua sắm do người rời tạo/được giao chuyển cho trưởng nhóm; nhóm trống bị xóa cùng toàn bộ dữ liệu (thực phẩm, tủ lạnh, danh sách mua sắm, bữa ăn, công thức, lịch sử) | `DELETE /user/group/leave` → `groupController.leaveGroup`; `services/groupService.js` (`removeUserFromGroup`, `deleteGroupData`); `GroupScreen.js` |
| UC13 | Thêm thành viên vào nhóm | A03 | Thêm người dùng theo `username`; người đó chưa được thuộc nhóm nào | `POST /user/group/add` → `groupController.addMember`; `GroupScreen.js` |
| UC14 | Xóa thành viên khỏi nhóm | A03 | Xóa một thành viên (không phải chính mình) khỏi nhóm | `DELETE /user/group` → `groupController.deleteMember`; `GroupScreen.js` |

### 3.3. Phân hệ Thực phẩm

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC15 | Xem danh sách thực phẩm | A02 | Xem các thực phẩm của nhóm kèm danh mục, đơn vị, ảnh, người tạo | `GET /food` → `foodController.getFoods`; `food/FoodListScreen.js` |
| UC16 | Tìm kiếm, lọc thực phẩm | A02 | Tìm theo tên (`q`) và lọc theo danh mục (`category`) | `GET /food?q=&category=` → `foodController.getFoods`; `FoodListScreen.js` |
| UC17 | Thêm thực phẩm | A02 | Tạo thực phẩm với tên (duy nhất trong nhóm), danh mục, đơn vị tính, ảnh | `POST /food` → `foodController.createFood`; `GET /food/category`, `GET /food/unit`; `food/FoodFormScreen.js` |
| UC18 | Sửa thực phẩm | A02 (người tạo), A03 | Đổi tên, danh mục, đơn vị, ảnh; chỉ người tạo hoặc trưởng nhóm | `PUT /food` → `foodController.updateFood`, `canEdit`; `FoodFormScreen.js` |
| UC19 | Xóa thực phẩm | A02 (người tạo), A03 | Xóa thực phẩm và dữ liệu liên quan (đồ trong tủ, món cần mua, bữa ăn, công thức) | `DELETE /food` → `foodController.deleteFood`; `FoodListScreen.js` |

### 3.4. Phân hệ Tủ lạnh

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC20 | Xem thực phẩm trong tủ lạnh | A02 | Xem đồ trong tủ, sắp theo hạn dùng: số lượng, vị trí, ghi chú, hạn | `GET /fridge` → `fridgeController.getItems`; `fridge/FridgeScreen.js` |
| UC21 | Tìm kiếm, lọc đồ trong tủ lạnh | A02 | Tìm theo tên, lọc theo danh mục | `GET /fridge?q=&category=`; bộ lọc trong `FridgeScreen.js` |
| UC22 | Thêm thực phẩm vào tủ lạnh | A02 | Chọn thực phẩm của nhóm, nhập số lượng, số ngày dùng được (`useWithin`), vị trí, ghi chú; hệ thống tính hạn dùng | `POST /fridge` → `fridgeController.createItem`; `fridge/FridgeFormScreen.js` |
| UC23 | Cập nhật thực phẩm trong tủ lạnh | A02 | Sửa số lượng, hạn dùng, vị trí, ghi chú, thực phẩm; giảm số lượng được ghi nhận là "đã dùng" | `PUT /fridge` → `fridgeController.updateItem` (tạo `Activity` loại `consume`); `FridgeFormScreen.js` |
| UC24 | Lấy thực phẩm ra khỏi tủ lạnh | A02 | Chọn "Đã dùng hết", "Bỏ đi (hỏng/hết hạn)" hoặc "Xóa khỏi tủ"; hai lựa chọn đầu được ghi lịch sử để thống kê | `DELETE /fridge` (`reason: consume/waste`) → `fridgeController.deleteItem`; `FridgeScreen.js` |
| UC25 | Xem thực phẩm sắp hết hạn | A02 | Xem các món sắp hết hạn ở Trang chủ | `HomeScreen.js` (tính từ `GET /fridge`); API `GET /fridge/expiring` → `fridgeController.getExpiring` |
| UC26 | Nhắc nhở thực phẩm sắp hết hạn | A05 | Mỗi giờ quét đồ sắp hết hạn (mặc định 3 ngày), gửi thông báo cho cả nhóm, mỗi món chỉ nhắc một lần; app còn tự đặt lịch nhắc cục bộ | `jobs/expiryReminder.js` (`runOnce`); `mobile/src/utils/notifications.js` (`scheduleExpiryReminders`) |

### 3.5. Phân hệ Mua sắm

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC27 | Xem danh sách mua sắm | A02 | Xem các danh sách của nhóm kèm món cần mua; lọc danh sách được giao cho mình | `GET /shopping/task` (`?mine=true`) → `shoppingController.getTasks`; `shopping/ShoppingListsScreen.js`, `ShoppingDetailScreen.js`, `HomeScreen.js` |
| UC28 | Tạo danh sách mua sắm | A03 | Tạo danh sách (tên, ngày, ghi chú) và giao cho một thành viên | `POST /shopping` → `shoppingController.createList`; `shopping/ShoppingFormScreen.js` |
| UC29 | Sửa danh sách mua sắm | A03 | Sửa tên, ngày, ghi chú hoặc đổi người được giao | `PUT /shopping` → `shoppingController.updateList`; `ShoppingFormScreen.js` |
| UC30 | Xóa danh sách mua sắm | A03 | Xóa danh sách và các món; đánh dấu đã đọc thông báo cũ của danh sách | `DELETE /shopping` → `shoppingController.deleteList`; `ShoppingDetailScreen.js` |
| UC31 | Thêm món cần mua | A03 | Thêm một hoặc nhiều thực phẩm kèm số lượng vào danh sách (không trùng món) | `POST /shopping/task` → `shoppingController.createTasks`; `ShoppingDetailScreen.js` |
| UC32 | Sửa món cần mua | A03 | Đổi thực phẩm hoặc số lượng của món | `PUT /shopping/task` → `shoppingController.updateTask`; `ShoppingDetailScreen.js` |
| UC33 | Xóa món cần mua | A03 | Xóa một món khỏi danh sách | `DELETE /shopping/task` → `shoppingController.deleteTask`; `ShoppingDetailScreen.js` |
| UC34 | Đánh dấu món đã mua | A02 (người được giao danh sách), A03 | Tick/bỏ tick "đã mua". Tick thì ghi một bản ghi lịch sử mua gắn với món; bỏ tick thì xóa đúng bản ghi đó; gửi lại trạng thái đang có thì không ghi gì (không đếm trùng khi tick lại hoặc bấm song song) | `PUT /shopping/task/done` → `shoppingController.markTask` (tạo/xóa `Activity` loại `purchase` theo `task`); `ShoppingDetailScreen.js` (`toggle`, `canMark`) |

### 3.6. Phân hệ Kế hoạch bữa ăn

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC35 | Xem kế hoạch bữa ăn | A02 | Xem lịch bữa sáng/trưa/tối theo ngày hoặc theo tuần; ranh giới ngày tính theo giờ Việt Nam | `GET /meal?date=` hoặc `?from=&to=` → `mealController.getPlans`; `utils/date.js`; `meal/MealPlanScreen.js`, `HomeScreen.js` |
| UC36 | Thêm bữa ăn vào kế hoạch | A03 | Chọn ngày, bữa (sáng/trưa/tối) và thực phẩm | `POST /meal` → `mealController.createPlan`; `meal/MealFormScreen.js` |
| UC37 | Sửa bữa ăn | A03 | Đổi thực phẩm, ngày hoặc bữa | `PUT /meal` → `mealController.updatePlan`; `MealFormScreen.js` |
| UC38 | Xóa bữa ăn | A03 | Xóa một bữa khỏi kế hoạch | `DELETE /meal` → `mealController.deletePlan`; `MealPlanScreen.js` |

### 3.7. Phân hệ Công thức, Gợi ý món & Trợ lý AI

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC39 | Xem danh sách công thức | A02 | Xem công thức của nhóm (yêu thích lên đầu), theo thực phẩm (`foodId`) hoặc tìm theo tên (`q`) | `GET /recipe` → `recipeController.getRecipes`; `recipe/RecipeListScreen.js` |
| UC40 | Xem chi tiết công thức | A02 | Xem mô tả và nội dung HTML của công thức | `recipe/RecipeDetailScreen.js`, `components/RecipeHtml.js` |
| UC41 | Thêm công thức | A02 | Tạo công thức gắn với một thực phẩm: tên, mô tả, nội dung HTML | `POST /recipe` → `recipeController.createRecipe`; `recipe/RecipeFormScreen.js` |
| UC42 | Sửa công thức | A02 (người tạo), A03 | Sửa tên, mô tả, nội dung, thực phẩm liên kết; chỉ người tạo công thức hoặc trưởng nhóm (nút sửa bị ẩn với người khác) | `PUT /recipe` → `recipeController.updateRecipe`, `groupHelper.isOwnerOrLeader`; `RecipeFormScreen.js`; `RecipeDetailScreen.js` (`canManage`) |
| UC43 | Xóa công thức | A02 (người tạo), A03 | Xóa công thức của nhóm; chỉ người tạo hoặc trưởng nhóm | `DELETE /recipe` → `recipeController.deleteRecipe`, `groupHelper.isOwnerOrLeader`; `RecipeDetailScreen.js` (`canManage`) |
| UC44 | Đánh dấu công thức yêu thích | A02 | Bật/tắt yêu thích cho công thức; mọi thành viên đều làm được (chỉ đổi `favorite` thì không cần là người tạo) | `PUT /recipe` (chỉ gửi `favorite`) → `recipeController.updateRecipe`; `RecipeDetailScreen.js` |
| UC45 | Gợi ý món ăn từ tủ lạnh | A02 | Gợi ý công thức có nguyên liệu đang có trong tủ, ưu tiên đồ sắp hết hạn; liệt kê đồ chưa có công thức | `GET /recipe/suggest` → `recipeController.suggest`; `recipe/SuggestScreen.js` |
| UC46 | Hỏi trợ lý AI "Bếp Nhỏ" | A02, A08 | Trò chuyện để được gợi ý món, thực đơn, đồ cần mua dựa trên tủ lạnh và công thức của nhóm; chữ hiện dần; lịch sử lưu trên máy và xóa được | `POST /chat` → `chatController.chat`; `services/chatbot.js`; `chat/ChatScreen.js` |

### 3.8. Phân hệ Thống kê & Thông báo

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC47 | Xem thống kê, báo cáo | A02 | Thống kê theo khoảng ngày (theo giờ Việt Nam, mặc định 30 ngày gần nhất): số món đã mua/đã dùng/bỏ đi, biểu đồ theo ngày, top thực phẩm, số đồ sắp hết hạn, tỉ lệ hoàn thành nhiệm vụ mua sắm | `GET /stats?from=&to=` → `statsController.getStats`; `stats/StatsScreen.js` |
| UC48 | Xem thông báo | A02 | Xem 50 thông báo gần nhất (chuông, chấm đỏ), bấm để mở màn hình liên quan | `GET /notification` → `notificationController.list`; `notification/NotificationsScreen.js`, `context/NotificationContext.js`, `components/NotificationBell.js` |
| UC49 | Đánh dấu thông báo đã đọc | A02 | Đánh dấu một số hoặc tất cả thông báo là đã đọc | `PUT /notification/read` → `notificationController.markRead`; `NotificationsScreen.js` |
| UC50 | Gửi thông báo cho thành viên | A07 | Use Case do hệ thống thực hiện: lưu thông báo, đẩy realtime cho người đang mở app và gửi Expo Push cho người đã đóng app | `utils/notify.js` (`notifyUsers`), `utils/push.js`, `realtime.js` |

### 3.9. Phân hệ Quản trị hệ thống

| Use Case ID | Tên Use Case | Actor liên quan | Mô tả chức năng | Module/File source code liên quan |
|---|---|---|---|---|
| UC51 | Xem tổng quan hệ thống | A04 | Xem số người dùng, nhóm, thực phẩm, danh mục, đơn vị | `GET /admin/overview` → `adminController.overview`; `admin/AdminScreen.js` (tab overview) |
| UC52 | Quản lý danh mục thực phẩm | A04 | Xem, thêm, đổi tên, xóa danh mục (tên duy nhất); không xóa được danh mục đang có thực phẩm dùng (mã `00923`) | `GET/POST/PUT/DELETE /admin/category` → `adminController.*Category`; `AdminScreen.js` (tab category) |
| UC53 | Quản lý đơn vị tính | A04 | Xem, thêm, đổi tên, xóa đơn vị tính (tên duy nhất); không xóa được đơn vị đang có thực phẩm dùng (mã `00924`) | `GET/POST/PUT/DELETE /admin/unit` → `adminController.*Unit`; `AdminScreen.js` (tab unit) |
| UC54 | Xem, tìm kiếm tài khoản người dùng | A04 | Xem tối đa 200 tài khoản mới nhất, tìm theo email/tên/username (từ khóa được tìm như chuỗi thường, ký tự đặc biệt của regex được thoát) | `GET /admin/users?q=` → `adminController.getUsers` (`validators.escapeRegex`); `AdminScreen.js` (tab users) |
| UC55 | Khóa / mở khóa tài khoản | A04 | Đổi `isActivated`; tài khoản bị khóa không đăng nhập và không gọi được API. Không được tự khóa chính mình (`00925`), không được khóa quản trị viên đang hoạt động cuối cùng (`00926`) | `PUT /admin/users` (`isActivated`) → `adminController.updateUser` (`isLastActiveAdmin`); `AdminScreen.js` |
| UC56 | Cấp / thu hồi quyền quản trị | A04 | Đổi `role` giữa `user` và `admin`. Không được tự hạ quyền chính mình, không được hạ quyền quản trị viên đang hoạt động cuối cùng | `PUT /admin/users` (`role`) → `adminController.updateUser`; `AdminScreen.js` |
| UC57 | Xóa tài khoản người dùng | A04 | Xóa tài khoản: xử lý nhóm như UC09 (chuyển trưởng nhóm, chuyển danh sách mua sắm, xóa nhóm trống cùng dữ liệu), xóa thông báo của người đó. Không được tự xóa chính mình, không được xóa quản trị viên đang hoạt động cuối cùng | `DELETE /admin/users` → `adminController.deleteUserById`; `services/groupService.js`; `AdminScreen.js` |
| UC58 | Xem nhật ký hệ thống | A04 | Xem log các request API (người gọi, method, đường dẫn, mã kết quả, IP) | `GET /admin/logs` → `adminController.getLogs`; `middleware/logger.js`; `AdminScreen.js` (tab logs) |

---

## 4. Quan hệ giữa các Use Case

### 4.1. Association (Actor – Use Case)

| Actor | Use Case liên kết trực tiếp |
|---|---|
| A01 Khách | UC01, UC02, UC04 |
| A02 Người dùng | UC05–UC12, UC15, UC17–UC20, UC22–UC25, UC27, UC34, UC35, UC39–UC43, UC45–UC48 |
| A03 Trưởng nhóm | UC13, UC14, UC28–UC33, UC36–UC38 (và mọi UC của A02 qua kế thừa) |
| A04 Quản trị viên hệ thống | UC51–UC54, UC58 (và mọi UC của A02 qua kế thừa) |
| A05 Bộ hẹn giờ hệ thống | UC26 |
| A06 Dịch vụ Email | UC03 |
| A07 Dịch vụ Expo Push | UC50 |
| A08 Anthropic Claude API | UC46 |

Ràng buộc điều kiện trên association (không tách thành Actor riêng):

- UC18, UC19: A02 chỉ thực hiện được với thực phẩm **do mình tạo** (`foodController.canEdit`); trưởng nhóm sửa/xóa được mọi thực phẩm của nhóm.
- UC42, UC43: A02 chỉ thực hiện được với công thức **do mình tạo** (`groupHelper.isOwnerOrLeader`); trưởng nhóm sửa/xóa được mọi công thức của nhóm. UC44 thì mọi thành viên đều làm được.
- UC34: A02 chỉ thực hiện được khi là **người được giao** danh sách (`list.assignedTo`), trưởng nhóm làm được với mọi danh sách.
- UC55–UC57: A04 không thực hiện được trên **chính tài khoản của mình** và trên **quản trị viên đang hoạt động cuối cùng** của hệ thống.
- UC10: chỉ khi người dùng **chưa thuộc nhóm**; UC11, UC12, UC15–UC47: yêu cầu **đã thuộc nhóm**.

### 4.2. Include

| Use Case gốc | Use Case được include | Căn cứ |
|---|---|---|
| UC01 Đăng ký tài khoản | UC03 Gửi mã xác thực | `register` luôn gọi `issueCode(user)` sau khi tạo tài khoản |
| UC26 Nhắc nhở thực phẩm sắp hết hạn | UC50 Gửi thông báo cho thành viên | `expiryReminder.runOnce` gọi `notifyUsers` cho mọi thành viên của nhóm có đồ sắp hết hạn |
| UC28 Tạo danh sách mua sắm | UC50 | `createList` gọi `notifyAssignee` (bỏ qua nếu trưởng nhóm tự giao cho chính mình) |
| UC29 Sửa danh sách mua sắm | UC50 | `updateList` báo người được giao mới/cũ hoặc báo danh sách được cập nhật |
| UC30 Xóa danh sách mua sắm | UC50 | `deleteList` báo người được giao rằng danh sách đã bị xóa |
| UC31 Thêm món cần mua | UC50 | `createTasks` báo người được giao có món mới |
| UC36 Thêm bữa ăn vào kế hoạch | UC50 | `createPlan` → `broadcastMeal(..., 'Có lịch bữa ăn mới')` báo các thành viên còn lại |
| UC37 Sửa bữa ăn | UC50 | `updatePlan` → `broadcastMeal(..., 'Lịch bữa ăn đã thay đổi')` |

> UC38 Xóa bữa ăn, UC32 Sửa món, UC33 Xóa món **không** include UC50: code chỉ phát sự kiện làm mới dữ liệu (`meal:changed`, `shopping:changed`), không tạo thông báo.

### 4.3. Extend

| Use Case mở rộng | Use Case gốc | Điều kiện mở rộng | Căn cứ |
|---|---|---|---|
| UC02 Xác minh email | UC04 Đăng nhập | Tài khoản chưa xác minh email (mã `00044`) | `LoginScreen.js`: khi lỗi `00044` hiện nút "Xác minh ngay" chuyển sang `Verify` |
| UC03 Gửi mã xác thực | UC02 Xác minh email | Người dùng bấm "Gửi lại mã" (bắt buộc khi mã hết hạn hoặc bị hủy do nhập sai 5 lần) | `VerifyScreen.js` hàm `resend` gọi `api.sendCode`; mã lỗi `00922` trong `verifyEmail` |
| UC16 Tìm kiếm, lọc thực phẩm | UC15 Xem danh sách thực phẩm | Người dùng nhập từ khóa / chọn danh mục | Tham số tùy chọn `q`, `category` trong `getFoods` |
| UC21 Tìm kiếm, lọc đồ trong tủ lạnh | UC20 Xem thực phẩm trong tủ lạnh | Người dùng nhập từ khóa / chọn danh mục | Bộ lọc `q`, `cat` trong `FridgeScreen.js`; tham số `q`, `category` trong `getItems` |
| UC22 Thêm thực phẩm vào tủ lạnh | UC34 Đánh dấu món đã mua | Sau khi tick "đã mua", người dùng chọn "Cho vào tủ" | `ShoppingDetailScreen.js` hàm `toggle` → `navigate('FridgeForm', { foodName })` |
| UC44 Đánh dấu công thức yêu thích | UC40 Xem chi tiết công thức | Người dùng bấm nút yêu thích | `RecipeDetailScreen.js` gọi `updateRecipe({ favorite })` |
| UC49 Đánh dấu thông báo đã đọc | UC48 Xem thông báo | Người dùng mở/đọc thông báo hoặc chọn "đọc tất cả" | `NotificationsScreen.js`, `NotificationContext.js` |
| UC55 Khóa / mở khóa tài khoản | UC54 Xem, tìm kiếm tài khoản | Admin bấm "Khóa"/"Mở khóa" trên một tài khoản | `AdminScreen.js` (tab users) |
| UC56 Cấp / thu hồi quyền quản trị | UC54 | Admin bấm "Cấp admin"/"Bỏ admin" | `AdminScreen.js` (tab users) |
| UC57 Xóa tài khoản người dùng | UC54 | Admin bấm "Xóa" và xác nhận | `AdminScreen.js` (tab users) |

### 4.4. Generalization

| Loại | Con | Cha | Căn cứ |
|---|---|---|---|
| Actor | A03 Trưởng nhóm | A02 Người dùng | `Group.admin` luôn nằm trong `Group.members`; mọi quyền thành viên đều áp dụng |
| Actor | A04 Quản trị viên hệ thống | A02 Người dùng | Admin dùng chung middleware `auth`; các route nghiệp vụ không chặn admin |

Không có generalization giữa các Use Case: các thao tác thêm/sửa/xóa trong code là các luồng riêng với ràng buộc riêng, không phải biến thể của một Use Case trừu tượng chung.

---

## 5. Sơ đồ Use Case tổng quan

Để sơ đồ dễ đọc, mỗi Use Case tổng quát gom một nhóm Use Case chi tiết ở mục 3 (mã UC chi tiết ghi trong ngoặc). Các quan hệ include/extend được thể hiện đầy đủ ở các sơ đồ chi tiết (mục 6).

```plantuml
@startuml
' PlantUML Use Case Diagram - Tổng quan hệ thống Đi chợ tiện lợi
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome
skinparam usecase {
  BackgroundColor #F5F9FF
  BorderColor #3B6EA5
}

actor "Khách" as Guest
actor "Người dùng\n(Thành viên nhóm)" as User
actor "Trưởng nhóm" as Leader
actor "Quản trị viên\nhệ thống" as Admin
actor "Bộ hẹn giờ\nhệ thống" as Timer

actor "Dịch vụ Email\n(SMTP)" as Mail <<Hệ thống ngoài>>
actor "Dịch vụ\nExpo Push" as Push <<Hệ thống ngoài>>
actor "Anthropic\nClaude API" as Claude <<Hệ thống ngoài>>

User <|-- Leader
User <|-- Admin

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Tài khoản & Xác thực" {
    usecase "Đăng ký, xác minh tài khoản\n(UC01–UC03)" as G01
    usecase "Đăng nhập, đăng xuất\n(UC04, UC05)" as G02
    usecase "Quản lý hồ sơ cá nhân\n(UC06–UC09)" as G03
  }
  package "Nhóm gia đình" {
    usecase "Tạo, xem, rời nhóm\n(UC10–UC12)" as G04
    usecase "Quản lý thành viên nhóm\n(UC13, UC14)" as G05
  }
  package "Thực phẩm & Tủ lạnh" {
    usecase "Quản lý thực phẩm\n(UC15–UC19)" as G06
    usecase "Quản lý tủ lạnh\n(UC20–UC25)" as G07
    usecase "Nhắc nhở thực phẩm sắp hết hạn\n(UC26)" as G08
  }
  package "Mua sắm" {
    usecase "Xem danh sách, đánh dấu đã mua\n(UC27, UC34)" as G09
    usecase "Quản lý danh sách mua sắm\n(UC28–UC33)" as G10
  }
  package "Kế hoạch bữa ăn" {
    usecase "Xem kế hoạch bữa ăn\n(UC35)" as G11
    usecase "Lập kế hoạch bữa ăn\n(UC36–UC38)" as G12
  }
  package "Công thức & Gợi ý" {
    usecase "Quản lý công thức nấu ăn\n(UC39–UC44)" as G13
    usecase "Gợi ý món ăn từ tủ lạnh\n(UC45)" as G14
    usecase "Hỏi trợ lý AI Bếp Nhỏ\n(UC46)" as G15
  }
  package "Thống kê & Thông báo" {
    usecase "Xem thống kê, báo cáo\n(UC47)" as G16
    usecase "Xem, đọc thông báo\n(UC48, UC49)" as G17
    usecase "Gửi thông báo cho thành viên\n(UC50)" as G18
  }
  package "Quản trị hệ thống" {
    usecase "Xem tổng quan, nhật ký hệ thống\n(UC51, UC58)" as G19
    usecase "Quản lý danh mục, đơn vị tính\n(UC52, UC53)" as G20
    usecase "Quản lý tài khoản người dùng\n(UC54–UC57)" as G21
  }
}

Guest --> G01
Guest --> G02

User --> G02
User --> G03
User --> G04
User --> G06
User --> G07
User --> G09
User --> G11
User --> G13
User --> G14
User --> G15
User --> G16
User --> G17

Leader --> G05
Leader --> G10
Leader --> G12

Admin --> G19
Admin --> G20
Admin --> G21

Timer --> G08

G01 --> Mail
G15 --> Claude
G18 --> Push

G08 ..> G18 : <<include>>
G10 ..> G18 : <<include>>
G12 ..> G18 : <<include>>
@enduml
```

---

## 6. Sơ đồ Use Case chi tiết

### 6.1. Phân hệ Tài khoản & Xác thực

```plantuml
@startuml
' PlantUML Use Case Diagram - Tài khoản & Xác thực
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Khách" as Guest
actor "Người dùng" as User
actor "Dịch vụ Email\n(SMTP)" as Mail <<Hệ thống ngoài>>

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Xác thực" {
    usecase "Đăng ký tài khoản" as UC01
    usecase "Xác minh email" as UC02
    usecase "Gửi mã xác thực" as UC03
    usecase "Đăng nhập" as UC04
    usecase "Đăng xuất" as UC05
  }
  package "Hồ sơ cá nhân" {
    usecase "Xem thông tin cá nhân" as UC06
    usecase "Cập nhật hồ sơ cá nhân" as UC07
    usecase "Đổi mật khẩu" as UC08
    usecase "Xóa tài khoản" as UC09
  }
}

Guest --> UC01
Guest --> UC02
Guest --> UC04

User --> UC05
User --> UC06
User --> UC07
User --> UC08
User --> UC09

UC01 ..> UC03 : <<include>>
UC03 ..> UC02 : <<extend>>\n[bấm "Gửi lại mã"]
UC02 ..> UC04 : <<extend>>\n[tài khoản chưa xác minh]

UC03 --> Mail

note right of UC04
  Kiểm tra mật khẩu trước; sai email hay
  sai mật khẩu đều báo chung một lỗi.
end note

note right of UC02
  Nhập sai 5 lần: mã bị hủy,
  phải gửi lại mã mới.
end note

note right of UC09
  Rời nhóm trước khi xóa (xem UC12),
  xóa thông báo của người dùng.
end note
@enduml
```

### 6.2. Phân hệ Nhóm gia đình

```plantuml
@startuml
' PlantUML Use Case Diagram - Nhóm gia đình
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng\n(Thành viên nhóm)" as User
actor "Trưởng nhóm" as Leader

User <|-- Leader

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Nhóm gia đình" {
    usecase "Tạo nhóm gia đình" as UC10
    usecase "Xem thành viên nhóm" as UC11
    usecase "Rời nhóm" as UC12
    usecase "Thêm thành viên vào nhóm" as UC13
    usecase "Xóa thành viên khỏi nhóm" as UC14
  }
}

User --> UC10
User --> UC11
User --> UC12

Leader --> UC13
Leader --> UC14

note right of UC10
  Chỉ khi người dùng
  chưa thuộc nhóm nào.
  Người tạo trở thành trưởng nhóm.
end note

note right of UC12
  Trưởng nhóm chỉ rời được
  khi nhóm không còn thành viên khác.
  Danh sách mua sắm của người rời
  chuyển cho trưởng nhóm.
  Nhóm trống bị xóa cùng toàn bộ
  dữ liệu của nhóm.
end note
@enduml
```

### 6.3. Phân hệ Thực phẩm

```plantuml
@startuml
' PlantUML Use Case Diagram - Thực phẩm
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng\n(Thành viên nhóm)" as User
actor "Trưởng nhóm" as Leader

User <|-- Leader

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Thực phẩm của nhóm" {
    usecase "Xem danh sách thực phẩm" as UC15
    usecase "Tìm kiếm, lọc thực phẩm" as UC16
    usecase "Thêm thực phẩm" as UC17
    usecase "Sửa thực phẩm" as UC18
    usecase "Xóa thực phẩm" as UC19
  }
}

User --> UC15
User --> UC17
User --> UC18
User --> UC19

UC16 ..> UC15 : <<extend>>\n[nhập từ khóa / chọn danh mục]

note right of UC18
  Sửa / xóa: chỉ người tạo thực phẩm
  hoặc trưởng nhóm (foodController.canEdit).
  Xóa thực phẩm xóa luôn đồ trong tủ,
  món cần mua, bữa ăn, công thức liên quan.
end note
@enduml
```

### 6.4. Phân hệ Tủ lạnh & Nhắc hạn dùng

```plantuml
@startuml
' PlantUML Use Case Diagram - Tủ lạnh
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng\n(Thành viên nhóm)" as User
actor "Bộ hẹn giờ\nhệ thống" as Timer
actor "Dịch vụ\nExpo Push" as Push <<Hệ thống ngoài>>

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Tủ lạnh" {
    usecase "Xem thực phẩm trong tủ lạnh" as UC20
    usecase "Tìm kiếm, lọc đồ trong tủ lạnh" as UC21
    usecase "Thêm thực phẩm vào tủ lạnh" as UC22
    usecase "Cập nhật thực phẩm trong tủ lạnh" as UC23
    usecase "Lấy thực phẩm ra khỏi tủ lạnh" as UC24
    usecase "Xem thực phẩm sắp hết hạn" as UC25
    usecase "Nhắc nhở thực phẩm sắp hết hạn" as UC26
  }
  package "Thông báo" {
    usecase "Gửi thông báo cho thành viên" as UC50
  }
}

User --> UC20
User --> UC22
User --> UC23
User --> UC24
User --> UC25

Timer --> UC26

UC21 ..> UC20 : <<extend>>\n[nhập từ khóa / chọn danh mục]
UC26 ..> UC50 : <<include>>
UC50 --> Push

note bottom of UC24
  Lý do: "Đã dùng hết" (consume),
  "Bỏ đi" (waste) được ghi lịch sử
  để thống kê; hoặc chỉ xóa khỏi tủ.
end note
@enduml
```

### 6.5. Phân hệ Mua sắm

```plantuml
@startuml
' PlantUML Use Case Diagram - Mua sắm
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng\n(Thành viên nhóm)" as User
actor "Trưởng nhóm" as Leader
actor "Dịch vụ\nExpo Push" as Push <<Hệ thống ngoài>>

User <|-- Leader

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Danh sách mua sắm" {
    usecase "Xem danh sách mua sắm" as UC27
    usecase "Tạo danh sách mua sắm" as UC28
    usecase "Sửa danh sách mua sắm" as UC29
    usecase "Xóa danh sách mua sắm" as UC30
    usecase "Thêm món cần mua" as UC31
    usecase "Sửa món cần mua" as UC32
    usecase "Xóa món cần mua" as UC33
    usecase "Đánh dấu món đã mua" as UC34
  }
  package "Tủ lạnh (phân hệ liên quan)" {
    usecase "Thêm thực phẩm vào tủ lạnh" as UC22
  }
  package "Thông báo (phân hệ liên quan)" {
    usecase "Gửi thông báo cho thành viên" as UC50
  }
}

User --> UC27
User --> UC34

Leader --> UC28
Leader --> UC29
Leader --> UC30
Leader --> UC31
Leader --> UC32
Leader --> UC33

UC28 ..> UC50 : <<include>>
UC29 ..> UC50 : <<include>>
UC30 ..> UC50 : <<include>>
UC31 ..> UC50 : <<include>>
UC22 ..> UC34 : <<extend>>\n[chọn "Cho vào tủ" sau khi mua]

UC50 --> Push

note right of UC34
  Thành viên chỉ đánh dấu được danh sách
  được giao cho mình; trưởng nhóm
  đánh dấu được mọi danh sách.
  Tick: ghi lịch sử mua; bỏ tick: xóa
  bản ghi đó (không đếm trùng).
end note
@enduml
```

### 6.6. Phân hệ Kế hoạch bữa ăn

```plantuml
@startuml
' PlantUML Use Case Diagram - Kế hoạch bữa ăn
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng\n(Thành viên nhóm)" as User
actor "Trưởng nhóm" as Leader
actor "Dịch vụ\nExpo Push" as Push <<Hệ thống ngoài>>

User <|-- Leader

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Kế hoạch bữa ăn" {
    usecase "Xem kế hoạch bữa ăn" as UC35
    usecase "Thêm bữa ăn vào kế hoạch" as UC36
    usecase "Sửa bữa ăn" as UC37
    usecase "Xóa bữa ăn" as UC38
  }
  package "Thông báo (phân hệ liên quan)" {
    usecase "Gửi thông báo cho thành viên" as UC50
  }
}

User --> UC35

Leader --> UC36
Leader --> UC37
Leader --> UC38

UC36 ..> UC50 : <<include>>
UC37 ..> UC50 : <<include>>
UC50 --> Push

note right of UC35
  Xem theo ngày hoặc theo tuần;
  mỗi ngày gồm bữa sáng, trưa, tối.
  Ngày tính theo giờ Việt Nam.
end note
@enduml
```

### 6.7. Phân hệ Công thức, Gợi ý món & Trợ lý AI

```plantuml
@startuml
' PlantUML Use Case Diagram - Công thức, Gợi ý & Trợ lý AI
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng\n(Thành viên nhóm)" as User
actor "Trưởng nhóm" as Leader
actor "Anthropic\nClaude API" as Claude <<Hệ thống ngoài>>

User <|-- Leader

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Công thức nấu ăn" {
    usecase "Xem danh sách công thức" as UC39
    usecase "Xem chi tiết công thức" as UC40
    usecase "Thêm công thức" as UC41
    usecase "Sửa công thức" as UC42
    usecase "Xóa công thức" as UC43
    usecase "Đánh dấu công thức yêu thích" as UC44
  }
  package "Gợi ý & Trợ lý AI" {
    usecase "Gợi ý món ăn từ tủ lạnh" as UC45
    usecase "Hỏi trợ lý AI Bếp Nhỏ" as UC46
  }
}

User --> UC39
User --> UC40
User --> UC41
User --> UC42
User --> UC43
User --> UC45
User --> UC46

UC44 ..> UC40 : <<extend>>\n[bấm nút yêu thích]
UC46 --> Claude

note right of UC42
  Sửa nội dung / xóa: chỉ người tạo
  công thức hoặc trưởng nhóm
  (groupHelper.isOwnerOrLeader).
  Yêu thích: mọi thành viên.
end note

note right of UC46
  Ngữ cảnh gửi kèm: tên người hỏi,
  đồ trong tủ lạnh (theo hạn dùng),
  công thức của nhóm.
  Tối đa 30 câu / 10 phút / người.
end note
@enduml
```

### 6.8. Phân hệ Thống kê & Thông báo

```plantuml
@startuml
' PlantUML Use Case Diagram - Thống kê & Thông báo
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng\n(Thành viên nhóm)" as User
actor "Dịch vụ\nExpo Push" as Push <<Hệ thống ngoài>>

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Thống kê" {
    usecase "Xem thống kê, báo cáo" as UC47
  }
  package "Thông báo" {
    usecase "Xem thông báo" as UC48
    usecase "Đánh dấu thông báo đã đọc" as UC49
    usecase "Gửi thông báo cho thành viên" as UC50
  }
}

User --> UC47
User --> UC48

UC49 ..> UC48 : <<extend>>\n[mở thông báo / đọc tất cả]
UC50 --> Push

note bottom of UC50
  Use Case do hệ thống thực hiện, được include bởi:
  UC26 Nhắc nhở hết hạn, UC28 Tạo DS mua sắm,
  UC29 Sửa DS, UC30 Xóa DS, UC31 Thêm món cần mua,
  UC36 Thêm bữa ăn, UC37 Sửa bữa ăn.
  Lưu thông báo (30 ngày), đẩy realtime (Socket.IO)
  và gửi Expo Push.
end note
@enduml
```

### 6.9. Phân hệ Quản trị hệ thống

```plantuml
@startuml
' PlantUML Use Case Diagram - Quản trị hệ thống
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome

actor "Người dùng" as User
actor "Quản trị viên\nhệ thống" as Admin

User <|-- Admin

rectangle "Hệ thống Đi chợ tiện lợi" {
  package "Quản trị hệ thống" {
    usecase "Xem tổng quan hệ thống" as UC51
    usecase "Quản lý danh mục thực phẩm" as UC52
    usecase "Quản lý đơn vị tính" as UC53
    usecase "Xem, tìm kiếm tài khoản người dùng" as UC54
    usecase "Khóa / mở khóa tài khoản" as UC55
    usecase "Cấp / thu hồi quyền quản trị" as UC56
    usecase "Xóa tài khoản người dùng" as UC57
    usecase "Xem nhật ký hệ thống" as UC58
  }
}

Admin --> UC51
Admin --> UC52
Admin --> UC53
Admin --> UC54
Admin --> UC58

UC55 ..> UC54 : <<extend>>
UC56 ..> UC54 : <<extend>>
UC57 ..> UC54 : <<extend>>

note right of UC52
  Xem, thêm, đổi tên, xóa.
  Danh mục và đơn vị tính dùng chung
  cho mọi nhóm khi thêm thực phẩm.
  Không xóa được khi đang có
  thực phẩm sử dụng.
end note

note right of UC55
  UC55–UC57 không áp dụng cho
  chính mình và cho quản trị viên
  đang hoạt động cuối cùng.
end note
@enduml
```

---

## 7. Nhận xét và phạm vi

### 7.1. Các chức năng đã xác định

- **58 Use Case** thuộc 9 phân hệ: Tài khoản & Xác thực (9), Nhóm gia đình (5), Thực phẩm (5), Tủ lạnh (7), Mua sắm (8), Kế hoạch bữa ăn (4), Công thức & Gợi ý & Trợ lý AI (8), Thống kê & Thông báo (4), Quản trị hệ thống (8).
- **8 Actor**: 5 actor chính (Khách, Người dùng, Trưởng nhóm, Quản trị viên hệ thống, Bộ hẹn giờ) và 3 actor phụ (Dịch vụ Email, Dịch vụ Expo Push, Anthropic Claude API).
- Mọi Use Case đều có route API và/hoặc màn hình tương ứng, trừ UC26 và UC50 là Use Case do hệ thống tự thực hiện (`jobs/expiryReminder.js`, `utils/notify.js`).

### 7.2. Các thành phần không mô hình hóa thành Use Case (lý do kỹ thuật)

| Thành phần | File | Lý do |
|---|---|---|
| Làm mới access token (`POST /user/refresh-token`) | `userController.refreshToken`, `mobile/src/api/client.js` | Axios tự gọi khi token hết hạn, người dùng không chủ động thực hiện |
| Lưu push token (`POST /user/push-token`) | `userController.savePushToken`, `AuthContext.js` (`registerPush`) | Tự động sau khi đăng nhập; là một phần kỹ thuật của UC50 |
| Ghi log request | `middleware/logger.js` | Hạ tầng; dữ liệu được khai thác qua UC58 |
| Giới hạn tần suất request | `middleware/rateLimit.js` | Hạ tầng bảo vệ hệ thống |
| Sự kiện realtime `shopping:changed`, `meal:changed`, `notifications:changed`, `chat:delta` | `realtime.js`, `mobile/src/utils/realtime.js` | Cơ chế đồng bộ giao diện, không phải mục tiêu của Actor |
| Phục vụ bản web đã build | `app.js` | Triển khai |
| Tạo dữ liệu mẫu | `seed.js` | Công cụ cho nhà phát triển |

### 7.3. Các chức năng chưa đủ thông tin để kết luận

- **`GET /fridge/expiring`** và **`GET /fridge/:foodName`** có trong backend nhưng không màn hình nào gọi (`mobile/src/api/index.js` khai báo `getExpiring`, `getFridgeItem` nhưng không được dùng). Trang chủ tự tính đồ sắp hết hạn từ `GET /fridge`. Đã gộp vào UC25/UC20; chưa rõ có client nào khác dùng hai API này không.
- **Nhắc hạn dùng cục bộ trên thiết bị** (`scheduleExpiryReminders` trong `HomeScreen.js`) được gộp vào UC26 như một kênh nhắc bổ sung, dù được kích hoạt bởi app chứ không phải Bộ hẹn giờ phía server.
- **Lịch sử trò chuyện với trợ lý AI** chỉ lưu trong `AsyncStorage` trên máy (40 tin gần nhất); thao tác xóa lịch sử được xem là một phần của UC46, không tách Use Case.

### 7.4. Những điểm cần xác nhận thêm với người dùng / chuyên viên nghiệp vụ

1. **Chuyển quyền trưởng nhóm:** không có chức năng chủ động chuyển quyền. Trưởng nhóm chỉ rời nhóm được khi không còn ai; quyền chỉ tự chuyển khi trưởng nhóm xóa tài khoản hoặc bị admin xóa. Cần xác nhận có cần Use Case "Chuyển quyền trưởng nhóm" không.
2. **Xóa nhóm trống xóa vĩnh viễn dữ liệu:** khi người cuối cùng rời nhóm hoặc bị xóa tài khoản, `groupService.deleteGroupData` xóa toàn bộ thực phẩm, tủ lạnh, danh sách mua sắm, bữa ăn, công thức và lịch sử thống kê của nhóm mà không hỏi lại. Cần xác nhận giao diện có cần cảnh báo rõ hậu quả này không.
3. **Xóa thành viên khỏi nhóm (UC14):** `groupController.deleteMember` chỉ gỡ người đó khỏi nhóm, **không** chuyển các danh sách mua sắm người đó tạo/được giao cho trưởng nhóm như khi tự rời nhóm (UC12) hay xóa tài khoản (UC09, UC57). Danh sách vẫn được giao cho người không còn trong nhóm. Cần xác nhận có nên xử lý giống UC12.
4. **Thêm thành viên:** thành viên được thêm thẳng theo `username` mà không cần đồng ý, và người dùng phải tự đặt `username` trong hồ sơ (UC07) thì mới được thêm. Cần xác nhận có cần luồng mời/chấp nhận không.
5. **Thông báo khi xóa bữa ăn / sửa, xóa món cần mua:** hiện chỉ làm mới dữ liệu, không gửi thông báo cho thành viên. Cần xác nhận đây có phải yêu cầu.
6. **Người được phân công:** đang mô hình hóa là điều kiện trên UC34 thay vì Actor riêng. Nếu tài liệu đặc tả coi đây là vai trò riêng, có thể tách thành Actor kế thừa "Người dùng".
7. **Quản trị viên hệ thống dùng chức năng gia đình:** code cho phép (chỉ cần `auth`), nên sơ đồ để Admin kế thừa Người dùng. Cần xác nhận admin có được tham gia nhóm gia đình trong vận hành thực tế không.

### 7.5. Thay đổi so với phiên bản tài liệu trước

Tài liệu đã được cập nhật theo các commit 1.1–1.8 trên nhánh `tong-hop`:

| Commit | Thay đổi trong code | Use Case cập nhật |
|---|---|---|
| 1.1 | Đăng nhập kiểm tra mật khẩu trước, không lộ email đã đăng ký | UC04 |
| 1.2 | Mã xác thực sinh bằng `crypto`, tối đa 5 lần nhập sai | UC02, UC03 |
| 1.3 | Tick/bỏ tick món không ghi trùng lịch sử mua | UC34 |
| 1.4 | Không xóa được danh mục, đơn vị tính đang được thực phẩm dùng | UC52, UC53 (đã giải quyết điểm cần xác nhận cũ về xóa danh mục/đơn vị) |
| 1.5 | Tìm kiếm tài khoản thoát ký tự regex, kiểm tra ID, chặn tự khóa/tự hạ quyền/tự xóa, bảo vệ admin cuối cùng | UC54–UC57 |
| 1.6 | `services/groupService.js`: xóa dữ liệu nhóm khi nhóm trống, chuyển danh sách mua sắm cho trưởng nhóm, xóa thông báo khi xóa tài khoản | UC09, UC12, UC57 |
| 1.7 | Chỉ người tạo hoặc trưởng nhóm được sửa nội dung, xóa công thức | UC42, UC43, UC44 (đã giải quyết điểm cần xác nhận cũ về quyền công thức) |
| 1.8 | Đầu ngày, cuối ngày tính theo giờ Việt Nam | UC35, UC47 |
