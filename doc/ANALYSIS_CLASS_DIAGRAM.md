# SƠ ĐỒ LỚP PHÂN TÍCH (ANALYSIS CLASS DIAGRAM) – HỆ THỐNG "ĐI CHỢ TIỆN LỢI"

## 1. Giới thiệu

### 1.1. Mục đích

Tài liệu xác định các **lớp phân tích** của hệ thống "Đi chợ tiện lợi" theo mô hình **BCE (Boundary – Control – Entity)**. Với mỗi lớp, tài liệu nêu trách nhiệm, thuộc tính, phương thức, quan hệ với các lớp khác, và cho biết lớp đó tham gia thực hiện những Use Case nào.

Đây là mô hình ở **mức phân tích**: lớp được đặt theo khái niệm nghiệp vụ và trách nhiệm, không ánh xạ 1-1 với file hay hàm trong code. Các khác biệt giữa mô hình và code được ghi ở mục 9.

### 1.2. Phạm vi phân tích

- Toàn bộ **58 Use Case** thuộc 9 phân hệ trong `USECASE_DIAGRAM.md`.
- Backend: `backend/src` (models, controllers, services, jobs, middleware, utils, realtime).
- Ứng dụng: `mobile/src` (screens, api, context, utils).
- Không mô hình hóa các thành phần thuần hạ tầng: làm mới token, giới hạn tần suất request, xử lý lỗi, upload file, phục vụ bản web, seed dữ liệu.

### 1.3. Tài liệu đầu vào

| Nguồn | Nội dung sử dụng |
|---|---|
| `USECASE_DIAGRAM.md` | 8 Actor, 58 Use Case, quan hệ include/extend, 9 phân hệ |
| `backend/src/models/*.js` | 13 schema Mongoose → các Entity, thuộc tính, tham chiếu (`ref`), ràng buộc duy nhất |
| `backend/src/controllers/*.js`, `services/chatbot.js`, `services/groupService.js`, `jobs/expiryReminder.js`, `utils/notify.js`, `utils/groupHelper.js`, `utils/date.js` | Luồng nghiệp vụ, kiểm tra quyền, dọn dữ liệu nhóm, ranh giới ngày theo giờ Việt Nam → các Control và phương thức |
| `backend/src/routes/index.js`, `middleware/auth.js` | Điểm tiếp nhận yêu cầu, phân quyền |
| `mobile/src/screens/**`, `mobile/src/navigation/AppNavigator.js` | Giao diện người dùng → các Boundary |
| `utils/mailer.js`, `utils/push.js`, `realtime.js`, `services/chatbot.js` | Giao tiếp với hệ thống ngoài → các Boundary hệ thống |

---

## 2. Phương pháp phân tích

### 2.1. Mô hình BCE

| Loại | Stereotype | Ý nghĩa trong hệ thống này | Màu trong sơ đồ |
|---|---|---|---|
| Boundary | `<<boundary>>` | Màn hình (nhóm màn hình) mà Actor thao tác; cổng giao tiếp với Actor là hệ thống ngoài (Email, Expo Push, Claude API, bộ hẹn giờ) và kênh realtime đẩy sự kiện tới ứng dụng | Xanh dương |
| Control | `<<control>>` | Điều phối luồng của một nhóm Use Case: kiểm tra dữ liệu, kiểm tra quyền, gọi Entity, kích hoạt thông báo | Vàng |
| Entity | `<<entity>>` | Khái niệm nghiệp vụ được lưu trữ lâu dài (hoặc trên thiết bị với `ChatMessage`) | Xanh lá |

Quy tắc giao tiếp: Actor ↔ Boundary ↔ Control ↔ Entity. Boundary không thao tác Entity trực tiếp. Control có thể gọi Control khác khi có Use Case include (ví dụ: gửi thông báo).

### 2.2. Nguyên tắc xác định lớp

1. **Boundary:** mỗi Boundary ứng với **một nhóm màn hình phục vụ cùng một nhóm Use Case** (ví dụ: `FoodListScreen` + `FoodFormScreen` gộp thành `FoodUI`), không tách từng component. Với mỗi Actor là hệ thống ngoài có đúng một Boundary giao tiếp.
2. **Control:** mỗi Control ứng với **một trách nhiệm nghiệp vụ**:
   - Có thể tách từ một controller trong code: `recipeController.suggest` → `SuggestionControl`; `adminController` → 3 Control.
   - Có thể lấy từ utils/jobs khi đó là logic nghiệp vụ: `utils/notify.js` → `NotificationControl`.
3. **Entity:** lấy từ các schema Mongoose có ý nghĩa nghiệp vụ.
   - Thuộc tính thuần kỹ thuật bị lược bỏ: `refreshToken`, `deviceId`, `timezone`, `_id`, `createdAt/updatedAt` (trừ khi có ý nghĩa nghiệp vụ).
   - Phương thức nghiệp vụ được gán cho Entity khi code có logic tương ứng (ví dụ: tính hạn dùng, kiểm tra trưởng nhóm), dù code đặt logic đó trong controller.
4. Không có lớp nào được tạo nếu không gắn với ít nhất một Use Case.

### 2.3. Nguyên tắc xác định quan hệ

| Quan hệ | Căn cứ |
|---|---|
| Association | Trường tham chiếu `ref` trong schema (ví dụ: `Food.category → Category`). Multiplicity lấy từ `required`, `default: null`, chỉ mục `unique` |
| Aggregation | Tập hợp trong đó thành phần sống độc lập: `Group.members[]`. Rời nhóm không xóa User |
| Composition | Thành phần bị xóa cùng tổng thể và không tồn tại nếu thiếu tổng thể: `ShoppingList` → `ShoppingTask` (`Task.deleteMany({ list })`), `Food` → `FridgeItem` (`FridgeItem.deleteMany({ food })`, `food` bắt buộc, duy nhất theo nhóm) |
| Dependency | Boundary gọi Control (qua API); Control đọc/ghi Entity; Control gọi Control/Boundary hệ thống ngoài |
| Generalization | Không có quan hệ kế thừa giữa các lớp phân tích (xem mục 8.5) |

---

## 3. Danh sách lớp phân tích

### 3.1. Boundary

| Class ID | Tên lớp | Loại lớp | Trách nhiệm | Source code liên quan |
|---|---|---|---|---|
| B01 | `LoginUI` | Boundary | Nhận email/mật khẩu, chuyển sang xác minh khi tài khoản chưa xác minh | `mobile/src/screens/auth/LoginScreen.js` |
| B02 | `RegisterUI` | Boundary | Nhận thông tin đăng ký | `screens/auth/RegisterScreen.js` |
| B03 | `VerifyEmailUI` | Boundary | Nhận mã xác thực, yêu cầu gửi lại mã | `screens/auth/VerifyScreen.js` |
| B04 | `ProfileUI` | Boundary | Hiển thị và sửa hồ sơ, đổi mật khẩu, xóa tài khoản, đăng xuất | `screens/profile/ProfileScreen.js`, `EditProfileScreen.js`, `ChangePasswordScreen.js` |
| B05 | `GroupUI` | Boundary | Tạo nhóm, xem thành viên, thêm/xóa thành viên, rời nhóm | `screens/group/GroupScreen.js` |
| B06 | `FoodUI` | Boundary | Danh sách, tìm kiếm, thêm/sửa/xóa thực phẩm | `screens/food/FoodListScreen.js`, `FoodFormScreen.js` |
| B07 | `FridgeUI` | Boundary | Xem, lọc, thêm, cập nhật, lấy thực phẩm ra khỏi tủ lạnh | `screens/fridge/FridgeScreen.js`, `FridgeFormScreen.js` |
| B08 | `HomeUI` | Boundary | Trang chủ: đồ sắp hết hạn, bữa ăn hôm nay, danh sách được giao; đặt lịch nhắc cục bộ | `screens/home/HomeScreen.js`, `utils/notifications.js` |
| B09 | `ShoppingUI` | Boundary | Danh sách mua sắm, chi tiết món, form danh sách, tick "đã mua" | `screens/shopping/ShoppingListsScreen.js`, `ShoppingDetailScreen.js`, `ShoppingFormScreen.js` |
| B10 | `MealPlanUI` | Boundary | Lịch bữa ăn theo tuần, form bữa ăn | `screens/meal/MealPlanScreen.js`, `MealFormScreen.js` |
| B11 | `RecipeUI` | Boundary | Danh sách, chi tiết (HTML), form công thức, nút yêu thích | `screens/recipe/RecipeListScreen.js`, `RecipeDetailScreen.js`, `RecipeFormScreen.js`, `components/RecipeHtml.js` |
| B12 | `SuggestUI` | Boundary | Hiển thị gợi ý món từ tủ lạnh | `screens/recipe/SuggestScreen.js` |
| B13 | `ChatUI` | Boundary | Hội thoại với trợ lý AI, hiện chữ dần, lưu và xóa lịch sử trên máy | `screens/chat/ChatScreen.js` |
| B14 | `StatsUI` | Boundary | Chọn khoảng thời gian, hiển thị thống kê | `screens/stats/StatsScreen.js` |
| B15 | `NotificationUI` | Boundary | Chuông, danh sách thông báo, đánh dấu đã đọc | `screens/notification/NotificationsScreen.js`, `components/NotificationBell.js`, `context/NotificationContext.js` |
| B16 | `AdminUI` | Boundary | Trang quản trị: tổng quan, danh mục, đơn vị, tài khoản, nhật ký | `screens/admin/AdminScreen.js` |
| B17 | `ReminderScheduler` | Boundary (Actor: Bộ hẹn giờ) | Nhận tín hiệu thời gian mỗi giờ để kích hoạt nhắc hạn dùng | `backend/src/jobs/expiryReminder.js` (`start`) |
| B18 | `EmailGateway` | Boundary (hệ thống ngoài) | Gửi email mã xác thực qua SMTP | `backend/src/utils/mailer.js` |
| B19 | `ExpoPushGateway` | Boundary (hệ thống ngoài) | Gửi thông báo đẩy qua Expo Push API | `backend/src/utils/push.js` |
| B20 | `ClaudeGateway` | Boundary (hệ thống ngoài) | Gửi ngữ cảnh và hội thoại tới Claude API, nhận câu trả lời dạng stream | `backend/src/services/chatbot.js` (`getClient`, `messages.stream`) |
| B21 | `RealtimeChannel` | Boundary | Kênh Socket.IO đẩy sự kiện tới ứng dụng của từng người dùng | `backend/src/realtime.js`, `mobile/src/utils/realtime.js` |

### 3.2. Control

| Class ID | Tên lớp | Loại lớp | Trách nhiệm | Source code liên quan |
|---|---|---|---|---|
| C01 | `AuthControl` | Control | Đăng ký, gửi/xác minh mã, đăng nhập, đăng xuất | `userController.register/login/logout/sendCode/verifyEmail`, `issueCode` |
| C02 | `ProfileControl` | Control | Xem/sửa hồ sơ, đổi mật khẩu, tự xóa tài khoản | `userController.getUser/editUser/changePassword/deleteUser` |
| C03 | `GroupControl` | Control | Tạo nhóm, quản lý thành viên, rời nhóm, gỡ người dùng khỏi nhóm khi rời/xóa tài khoản, dọn dữ liệu của nhóm trống | `groupController.*`; `services/groupService.js` (`removeUserFromGroup`, `deleteGroupData`) dùng bởi `groupController.leaveGroup`, `userController.deleteUser`, `adminController.deleteUserById`; `utils/groupHelper.js` |
| C04 | `FoodControl` | Control | Tìm kiếm, thêm, sửa, xóa thực phẩm của nhóm; kiểm tra quyền sửa; xóa dữ liệu phụ thuộc | `foodController.*` (`canEdit`) |
| C05 | `CatalogControl` | Control | Quản lý danh mục và đơn vị tính dùng chung (chặn xóa khi đang được thực phẩm dùng); cung cấp danh sách cho form thực phẩm | `adminController.getCategories/createCategory/editCategory/deleteCategory/getUnits/createUnit/editUnit/deleteUnit` |
| C06 | `FridgeControl` | Control | Quản lý đồ trong tủ lạnh, tính hạn dùng, ghi lịch sử dùng/bỏ | `fridgeController.*` |
| C07 | `ExpiryReminderControl` | Control | Quét đồ sắp hết hạn, gom theo nhóm, gửi nhắc, đánh dấu đã nhắc | `jobs/expiryReminder.js` (`runOnce`) |
| C08 | `ShoppingControl` | Control | Quản lý danh sách và món cần mua, phân công, đánh dấu đã mua, ghi lịch sử mua | `shoppingController.*` |
| C09 | `MealPlanControl` | Control | Quản lý kế hoạch bữa ăn, báo thay đổi cho thành viên | `mealController.*` |
| C10 | `RecipeControl` | Control | Quản lý công thức nấu ăn (sửa nội dung/xóa: người tạo hoặc trưởng nhóm) và đánh dấu yêu thích | `recipeController.getRecipes/createRecipe/updateRecipe/deleteRecipe`; `groupHelper.isOwnerOrLeader` |
| C11 | `SuggestionControl` | Control | Gợi ý công thức theo đồ đang có trong tủ, ưu tiên đồ sắp hết hạn | `recipeController.suggest` |
| C12 | `ChatAssistantControl` | Control | Kiểm tra hội thoại, giới hạn tần suất, dựng ngữ cảnh gia đình, gọi mô hình AI | `chatController.chat`, `services/chatbot.js` (`buildContext`, `reply`) |
| C13 | `StatisticsControl` | Control | Tổng hợp thống kê mua/dùng/bỏ, top thực phẩm, chuỗi theo ngày, tỉ lệ hoàn thành (ngày theo giờ Việt Nam) | `statsController.getStats`; `utils/date.js` |
| C14 | `NotificationControl` | Control | Tạo thông báo, đẩy realtime và push; liệt kê, đánh dấu đã đọc | `utils/notify.js`, `notificationController.*` |
| C15 | `AccountAdminControl` | Control | Tìm kiếm, khóa/mở khóa, phân quyền, xóa tài khoản; chặn thao tác trên chính mình và trên admin đang hoạt động cuối cùng | `adminController.getUsers/updateUser/deleteUserById` (`isActiveAdmin`, `isLastActiveAdmin`) |
| C16 | `SystemMonitorControl` | Control | Số liệu tổng quan và nhật ký hệ thống | `adminController.overview/getLogs`, `middleware/logger.js` |

### 3.3. Entity

| Class ID | Tên lớp | Loại lớp | Trách nhiệm | Source code liên quan |
|---|---|---|---|---|
| E01 | `User` | Entity | Tài khoản người dùng: thông tin cá nhân, vai trò, trạng thái xác minh/khóa | `models/User.js` |
| E02 | `Group` | Entity | Nhóm gia đình: trưởng nhóm và các thành viên | `models/Group.js` |
| E03 | `Category` | Entity | Danh mục thực phẩm dùng chung toàn hệ thống | `models/Category.js` |
| E04 | `Unit` | Entity | Đơn vị tính dùng chung toàn hệ thống | `models/Unit.js` |
| E05 | `Food` | Entity | Thực phẩm của một nhóm (tên duy nhất trong nhóm) | `models/Food.js` |
| E06 | `FridgeItem` | Entity | Thực phẩm đang có trong tủ lạnh: số lượng, hạn dùng, vị trí | `models/FridgeItem.js` |
| E07 | `ShoppingList` | Entity | Danh sách mua sắm do trưởng nhóm tạo và giao cho một thành viên | `models/ShoppingList.js` |
| E08 | `ShoppingTask` | Entity | Món cần mua trong danh sách, trạng thái đã mua | `models/Task.js` |
| E09 | `MealPlan` | Entity | Một bữa ăn (sáng/trưa/tối) trong kế hoạch của nhóm | `models/MealPlan.js` |
| E10 | `Recipe` | Entity | Công thức nấu ăn gắn với một thực phẩm chính | `models/Recipe.js` |
| E11 | `Activity` | Entity | Bản ghi lịch sử mua / dùng / bỏ thực phẩm, nguồn dữ liệu thống kê; bản ghi mua gắn với món cần mua đã sinh ra nó | `models/Activity.js` |
| E12 | `Notification` | Entity | Thông báo gửi tới một người dùng, lưu 30 ngày | `models/Notification.js` |
| E13 | `SystemLog` | Entity | Nhật ký một request API | `models/Log.js` |
| E14 | `ChatMessage` | Entity (lưu trên thiết bị) | Một tin nhắn trong hội thoại với trợ lý AI | `chatController.cleanMessages`, `ChatScreen.js` (AsyncStorage `chat:<userId>`) |

Kiểu liệt kê (giá trị, không phải lớp độc lập): `Role {USER, ADMIN}`, `Gender {MALE, FEMALE, OTHER}`, `MealType {SANG, TRUA, TOI}`, `ActivityType {PURCHASE, CONSUME, WASTE}`, `ChatRole {USER, ASSISTANT}`.

---

## 4. Chi tiết các lớp

### 4.1. Boundary

#### B01. LoginUI `<<boundary>>`
- **Trách nhiệm:** nhận thông tin đăng nhập; khi hệ thống báo tài khoản chưa xác minh (mã `00044`) thì đề nghị chuyển sang `VerifyEmailUI`.
- **Thuộc tính:** `email: String`, `password: String`.
- **Phương thức:** `+submitLogin()`, `+openVerifyEmail()`.
- **Lớp liên quan:** `AuthControl`, `VerifyEmailUI`. **Use Case:** UC04, UC02 (extend).

#### B02. RegisterUI `<<boundary>>`
- **Trách nhiệm:** nhận tên, email, mật khẩu; sau khi đăng ký thì chuyển sang `VerifyEmailUI`.
- **Thuộc tính:** `name: String`, `email: String`, `password: String`.
- **Phương thức:** `+submitRegister()`.
- **Lớp liên quan:** `AuthControl`. **Use Case:** UC01.

#### B03. VerifyEmailUI `<<boundary>>`
- **Trách nhiệm:** nhận mã 6 số, gửi lại mã.
- **Thuộc tính:** `code: String`, `confirmToken: String`.
- **Phương thức:** `+submitCode()`, `+resendCode()`.
- **Lớp liên quan:** `AuthControl`. **Use Case:** UC02, UC03.

#### B04. ProfileUI `<<boundary>>`
- **Trách nhiệm:** hiển thị hồ sơ, form sửa hồ sơ (kèm ảnh), đổi mật khẩu, xóa tài khoản, đăng xuất.
- **Phương thức:** `+showProfile()`, `+submitProfileChanges()`, `+submitChangePassword()`, `+confirmDeleteAccount()`, `+logout()`.
- **Lớp liên quan:** `ProfileControl`, `AuthControl`. **Use Case:** UC05–UC09.

#### B05. GroupUI `<<boundary>>`
- **Trách nhiệm:** tạo nhóm khi chưa có; hiển thị thành viên; trưởng nhóm thấy thêm ô nhập username và nút xóa thành viên.
- **Phương thức:** `+createGroup()`, `+showMembers()`, `+addMember(username: String)`, `+removeMember(username: String)`, `+leaveGroup()`.
- **Lớp liên quan:** `GroupControl`. **Use Case:** UC10–UC14.

#### B06. FoodUI `<<boundary>>`
- **Thuộc tính:** `keyword: String`, `category: String`.
- **Phương thức:** `+search()`, `+submitFood()`, `+deleteFood()`.
- **Lớp liên quan:** `FoodControl`, `CatalogControl`. **Use Case:** UC15–UC19.

#### B07. FridgeUI `<<boundary>>`
- **Thuộc tính:** `keyword: String`, `category: String`.
- **Phương thức:** `+showItems()`, `+filter()`, `+submitItem()`, `+markUsedUp()`, `+markWasted()`, `+removeItem()`.
- **Lớp liên quan:** `FridgeControl`, `FoodControl` (chọn thực phẩm). **Use Case:** UC20–UC24, UC22 (extend từ UC34).

#### B08. HomeUI `<<boundary>>`
- **Trách nhiệm:** trang tổng hợp; tự đặt lịch nhắc cục bộ trên thiết bị cho đồ sắp hết hạn.
- **Phương thức:** `+showExpiringItems()`, `+showTodayMeals()`, `+showMyShoppingLists()`, `+scheduleLocalExpiryReminders()`.
- **Lớp liên quan:** `FridgeControl`, `MealPlanControl`, `ShoppingControl`. **Use Case:** UC25, UC26 (kênh cục bộ), UC27, UC35.

#### B09. ShoppingUI `<<boundary>>`
- **Phương thức:** `+showLists()`, `+submitList()`, `+deleteList()`, `+submitTask()`, `+deleteTask()`, `+toggleTaskDone()`, `+offerPutIntoFridge()`.
- **Lớp liên quan:** `ShoppingControl`, `FridgeUI` (điều hướng "Cho vào tủ"). **Use Case:** UC27–UC34.

#### B10. MealPlanUI `<<boundary>>`
- **Phương thức:** `+showWeek()`, `+submitMeal()`, `+deleteMeal()`.
- **Lớp liên quan:** `MealPlanControl`. **Use Case:** UC35–UC38.

#### B11. RecipeUI `<<boundary>>`
- **Phương thức:** `+showRecipes()`, `+search()`, `+showRecipeDetail()`, `+submitRecipe()`, `+deleteRecipe()`, `+toggleFavorite()`.
- **Ghi chú:** nút sửa/xóa chỉ hiện cho người tạo công thức hoặc trưởng nhóm (`canManage`); nút yêu thích hiện cho mọi thành viên.
- **Lớp liên quan:** `RecipeControl`. **Use Case:** UC39–UC44.

#### B12. SuggestUI `<<boundary>>`
- **Phương thức:** `+showSuggestions()`, `+openChat()`.
- **Lớp liên quan:** `SuggestionControl`, `ChatUI`. **Use Case:** UC45.

#### B13. ChatUI `<<boundary>>`
- **Thuộc tính:** `history: List<ChatMessage>` (tối đa 40 tin, lưu trên máy).
- **Phương thức:** `+sendQuestion(text: String)`, `+showStreamingReply()`, `+retry()`, `+clearHistory()`.
- **Lớp liên quan:** `ChatAssistantControl`, `RealtimeChannel` (nhận `chat:delta`). **Use Case:** UC46.

#### B14. StatsUI `<<boundary>>`
- **Thuộc tính:** `from: Date`, `to: Date`.
- **Phương thức:** `+showStatistics()`.
- **Lớp liên quan:** `StatisticsControl`. **Use Case:** UC47.

#### B15. NotificationUI `<<boundary>>`
- **Phương thức:** `+showNotifications()`, `+openNotification()`, `+markAllRead()`.
- **Lớp liên quan:** `NotificationControl`, `RealtimeChannel`. **Use Case:** UC48, UC49.

#### B16. AdminUI `<<boundary>>`
- **Phương thức:** `+showOverview()`, `+manageCategories()`, `+manageUnits()`, `+searchUsers()`, `+toggleLock()`, `+toggleAdminRole()`, `+deleteUser()`, `+showLogs()`.
- **Lớp liên quan:** `SystemMonitorControl`, `CatalogControl`, `AccountAdminControl`. **Use Case:** UC51–UC58.

#### B17. ReminderScheduler `<<boundary>>`
- **Trách nhiệm:** điểm tiếp nhận của Actor "Bộ hẹn giờ hệ thống": chạy lần đầu sau 10 giây, sau đó mỗi giờ.
- **Thuộc tính:** `interval: Duration = 1 giờ`.
- **Phương thức:** `+onTick()`.
- **Lớp liên quan:** `ExpiryReminderControl`. **Use Case:** UC26.

#### B18. EmailGateway `<<boundary>>`
- **Phương thức:** `+sendVerificationCode(email: String, code: String): Boolean` (trả `false` khi chưa cấu hình SMTP; khi đó mã được in ra log).
- **Lớp liên quan:** `AuthControl`. **Use Case:** UC01, UC03.

#### B19. ExpoPushGateway `<<boundary>>`
- **Phương thức:** `+sendPush(tokens: List<String>, title: String, body: String, data: Map)` (chỉ gửi token dạng `ExponentPushToken`).
- **Lớp liên quan:** `NotificationControl`. **Use Case:** UC50.

#### B20. ClaudeGateway `<<boundary>>`
- **Thuộc tính:** `model: String`, `effort: String`, `maxTokens: Integer = 16000`.
- **Phương thức:** `+streamReply(systemPrompt: String, familyContext: String, messages: List<ChatMessage>): String`, `+isConfigured(): Boolean`.
- **Lớp liên quan:** `ChatAssistantControl`. **Use Case:** UC46.

#### B21. RealtimeChannel `<<boundary>>`
- **Trách nhiệm:** xác thực kết nối bằng access token; mỗi người dùng có một phòng riêng.
- **Phương thức:** `+emitToUsers(users: List<User>, event: String, payload: Map)`.
- **Lớp liên quan:** `NotificationControl`, `ShoppingControl`, `MealPlanControl`, `ChatAssistantControl`, `NotificationUI`, `ChatUI`. **Use Case:** UC46, UC48, UC50 (và làm mới dữ liệu ở UC28–UC38).

### 4.2. Control

#### C01. AuthControl `<<control>>`
- **Trách nhiệm:**
  - Kiểm tra định dạng email/mật khẩu (≥ 6 ký tự), tên 3–30 ký tự.
  - Chặn email trùng.
  - Đăng nhập: so mật khẩu trước (khi email không tồn tại vẫn so với một hash giả để thời gian phản hồi như nhau); sai email hay sai mật khẩu đều trả cùng một lỗi. Chỉ khi đúng mật khẩu mới chặn tài khoản bị khóa hoặc chưa xác minh.
  - Sinh mã xác thực ngẫu nhiên an toàn (`crypto.randomInt`); nhập sai quá 5 lần thì hủy mã, buộc gửi lại. Bộ đếm tăng nguyên tử để các request song song không vượt giới hạn.
  - Cấp phiên đăng nhập khi đăng nhập hoặc xác minh thành công.
- **Thuộc tính:** `maxVerifyAttempts: Integer = 5`, `codeLifetime: Duration = 15 phút`.
- **Phương thức:**
  - `+register(name: String, email: String, password: String): User`
  - `+sendVerificationCode(email: String)`
  - `+verifyEmail(code: String, confirmToken: String): User`
  - `+login(email: String, password: String): User`
  - `+logout(user: User)`
- **Lớp liên quan:** `User`, `EmailGateway`. **Use Case:** UC01–UC05.

#### C02. ProfileControl `<<control>>`
- **Phương thức:**
  - `+getProfile(user: User): User`
  - `+updateProfile(user: User, name: String, username: String, gender: Gender, birthDate: Date, language: String, photo: Image)`: username phải duy nhất.
  - `+changePassword(user: User, oldPassword: String, newPassword: String)`: mật khẩu mới phải khác mật khẩu cũ.
  - `+deleteAccount(user: User)`: gỡ khỏi nhóm qua `GroupControl.removeUserFromGroup`, xóa `Notification` của người dùng, rồi xóa `User`.
- **Lớp liên quan:** `User`, `Notification`, `GroupControl`. **Use Case:** UC06–UC09.

#### C03. GroupControl `<<control>>`
- **Phương thức:**
  - `+createGroup(user: User): Group`: chỉ khi người dùng chưa có nhóm.
  - `+getMembers(user: User): List<User>`
  - `+addMember(leader: User, username: String)`: người được thêm chưa thuộc nhóm nào.
  - `+removeMember(leader: User, username: String)`
  - `+leaveGroup(user: User)`: trưởng nhóm chỉ rời được khi nhóm chỉ còn mình; sau đó gọi `removeUserFromGroup`.
  - `+removeUserFromGroup(user: User)`: bỏ user khỏi `members`; nếu nhóm trống thì `deleteGroupData` rồi xóa nhóm; nếu còn người thì chuyển quyền trưởng nhóm cho thành viên đầu tiên (khi user là trưởng nhóm) và chuyển các `ShoppingList` do user tạo/được giao cho trưởng nhóm.
  - `-deleteGroupData(group: Group)`: xóa `ShoppingTask`, `ShoppingList`, `Food`, `FridgeItem`, `MealPlan`, `Recipe`, `Activity` của nhóm.
- **Lớp liên quan:** `Group`, `User`, `Food`, `FridgeItem`, `ShoppingList`, `ShoppingTask`, `MealPlan`, `Recipe`, `Activity`. **Use Case:** UC09–UC14, UC57.

#### C04. FoodControl `<<control>>`
- **Phương thức:**
  - `+searchFoods(user: User, keyword: String, category: String): List<Food>`
  - `+createFood(user: User, name: String, categoryName: String, unitName: String, image: Image): Food`
  - `+updateFood(user: User, name: String, newName: String, newCategory: String, newUnit: String, image: Image): Food`
  - `+deleteFood(user: User, name: String)`: xóa kèm `FridgeItem`, `ShoppingTask`, `MealPlan`, `Recipe` của thực phẩm.
  - `-canEdit(user: User, food: Food): Boolean`: người tạo hoặc trưởng nhóm.
- **Lớp liên quan:** `Food`, `Category`, `Unit`, `Group`, `FridgeItem`, `ShoppingTask`, `MealPlan`, `Recipe`. **Use Case:** UC15–UC19.

#### C05. CatalogControl `<<control>>`
- **Phương thức:**
  - `+getCategories(): List<Category>`, `+createCategory(name: String)`, `+renameCategory(oldName: String, newName: String)`, `+deleteCategory(name: String)`
  - `+getUnits(): List<Unit>`, `+createUnit(name: String)`, `+renameUnit(oldName: String, newName: String)`, `+deleteUnit(name: String)`
  - `deleteCategory` / `deleteUnit` từ chối khi còn `Food` tham chiếu (mã `00923` / `00924`).
- **Lớp liên quan:** `Category`, `Unit`, `Food`. **Use Case:** UC52, UC53, UC17 (đọc danh sách).

#### C06. FridgeControl `<<control>>`
- **Phương thức:**
  - `+getItems(user: User, keyword: String, category: String): List<FridgeItem>`: sắp theo hạn dùng.
  - `+addItem(user: User, foodName: String, quantity: Real, useWithin: Integer, location: String, note: String): FridgeItem`: mỗi thực phẩm chỉ có một mục trong tủ.
  - `+updateItem(user: User, item: FridgeItem, quantity: Real, useWithin: Integer, foodName: String, location: String, note: String)`: giảm số lượng thì ghi `Activity(CONSUME)`.
  - `+removeItem(user: User, foodName: String, reason: ActivityType [0..1])`
  - `+getExpiring(user: User, days: Integer): List<FridgeItem>`
- **Lớp liên quan:** `FridgeItem`, `Food`, `Activity`. **Use Case:** UC20–UC25.

#### C07. ExpiryReminderControl `<<control>>`
- **Thuộc tính:** `remindDays: Integer = 3`.
- **Phương thức:** `+runReminder(): Integer`: lấy các `FridgeItem` sắp hết hạn chưa được nhắc, gom theo nhóm, gửi một thông báo cho mỗi nhóm, rồi đánh dấu `notifiedAt`.
- **Lớp liên quan:** `FridgeItem`, `User`, `NotificationControl`. **Use Case:** UC26.

#### C08. ShoppingControl `<<control>>`
- **Phương thức:**
  - `+getLists(user: User, mineOnly: Boolean): List<ShoppingList>`
  - `+createList(leader: User, name: String, assignee: String, date: Date, note: String): ShoppingList`
  - `+updateList(leader: User, list: ShoppingList, name: String, assignee: String, date: Date, note: String)`
  - `+deleteList(leader: User, list: ShoppingList)`
  - `+addTasks(leader: User, list: ShoppingList, items: List<ShoppingTask>)`: không trùng món trong danh sách.
  - `+updateTask(leader: User, task: ShoppingTask, foodName: String, quantity: String)`
  - `+deleteTask(leader: User, task: ShoppingTask)`
  - `+markTaskDone(user: User, task: ShoppingTask, done: Boolean)`: người được giao hoặc trưởng nhóm. Trạng thái không đổi thì không làm gì. Chỉ cập nhật khi trạng thái trong CSDL vẫn là trạng thái cũ (chống ghi trùng khi bấm song song). Tick: ghi `Activity(PURCHASE)` gắn với `task`; bỏ tick: xóa `Activity(PURCHASE)` của `task`.
  - Xóa danh sách / xóa món **không** xóa `Activity(PURCHASE)` đã ghi: lịch sử mua vẫn giữ cho thống kê.
- **Lớp liên quan:** `ShoppingList`, `ShoppingTask`, `Food`, `Group`, `User`, `Activity`, `NotificationControl`, `RealtimeChannel`. **Use Case:** UC27–UC34.

#### C09. MealPlanControl `<<control>>`
- **Phương thức:**
  - `+getPlans(user: User, from: Date, to: Date): List<MealPlan>`: đầu ngày `from`, cuối ngày `to` tính theo giờ Việt Nam (UTC+7).
  - `+createPlan(leader: User, foodName: String, date: Date, meal: MealType): MealPlan`
  - `+updatePlan(leader: User, plan: MealPlan, foodName: String, date: Date, meal: MealType)`
  - `+deletePlan(leader: User, plan: MealPlan)`
- **Lớp liên quan:** `MealPlan`, `Food`, `Group`, `NotificationControl`, `RealtimeChannel`. **Use Case:** UC35–UC38.

#### C10. RecipeControl `<<control>>`
- **Phương thức:**
  - `+getRecipes(user: User, food: Food [0..1], keyword: String): List<Recipe>`: món yêu thích xếp trước.
  - `+createRecipe(user: User, foodName: String, name: String, description: String, htmlContent: String): Recipe`
  - `+updateRecipe(user: User, recipe: Recipe, foodName: String, name: String, description: String, htmlContent: String)`: yêu cầu `canEdit`.
  - `+deleteRecipe(user: User, recipe: Recipe)`: yêu cầu `canEdit`.
  - `+toggleFavorite(user: User, recipe: Recipe)`: mọi thành viên nhóm.
  - `-canEdit(user: User, recipe: Recipe): Boolean`: người tạo (`Recipe.isCreatedBy`) hoặc trưởng nhóm (`Group.isLeader`).
- **Lớp liên quan:** `Recipe`, `Food`, `Group`, `User`. **Use Case:** UC39–UC44.

#### C11. SuggestionControl `<<control>>`
- **Phương thức:**
  - `+suggestFromFridge(user: User): List<Recipe>`: công thức có nguyên liệu chính trong tủ (số lượng > 0), sắp theo số ngày còn lại; ghi lý do "sắp hết hạn" khi ≤ 3 ngày.
  - `+findFoodsWithoutRecipe(user: User): List<Food>`
- **Lớp liên quan:** `FridgeItem`, `Recipe`, `Food`. **Use Case:** UC45.

#### C12. ChatAssistantControl `<<control>>`
- **Thuộc tính:** `maxHistory: Integer = 20`, `maxContentLength: Integer = 4000`, `limitPerWindow: Integer = 30` (trong 10 phút).
- **Phương thức:**
  - `+ask(user: User, history: List<ChatMessage>): String`
  - `-validateHistory(history: List<ChatMessage>): Boolean`: xen kẽ user/assistant, kết thúc bằng user.
  - `-checkRateLimit(user: User): Boolean`
  - `-buildFamilyContext(user: User): String`: liệt kê tủ lạnh theo hạn dùng (đánh dấu đồ quá hạn) và tối đa 50 công thức.
- **Lớp liên quan:** `ChatMessage`, `FridgeItem`, `Recipe`, `User`, `ClaudeGateway`, `RealtimeChannel`. **Use Case:** UC46.

#### C13. StatisticsControl `<<control>>`
- **Phương thức** (mặc định 30 ngày gần nhất; đầu ngày, cuối ngày tính theo giờ Việt Nam):
  - `+getStatistics(user: User, from: Date, to: Date)`
  - `-summarizeByType(group: Group, from: Date, to: Date)`
  - `-topFoods(group: Group, from: Date, to: Date)`: top 5 mỗi loại.
  - `-dailySeries(group: Group, from: Date, to: Date)`
  - `-taskCompletion(group: Group, from: Date, to: Date)`
- **Lớp liên quan:** `Activity`, `FridgeItem`, `ShoppingList`, `ShoppingTask`. **Use Case:** UC47.

#### C14. NotificationControl `<<control>>`
- **Phương thức:**
  - `+notifyUsers(users: List<User>, title: String, body: String, data: Map)`: lưu `Notification`, đẩy qua `RealtimeChannel`, gửi qua `ExpoPushGateway`.
  - `+listNotifications(user: User): List<Notification>`: 50 thông báo gần nhất.
  - `+markRead(user: User, notifications: List<Notification>)`
  - `+markAllRead(user: User)`
- **Lớp liên quan:** `Notification`, `User`, `ExpoPushGateway`, `RealtimeChannel`. **Use Case:** UC48–UC50 (được include bởi UC26, UC28–UC31, UC36, UC37).

#### C15. AccountAdminControl `<<control>>`
- **Phương thức:**
  - `+searchUsers(keyword: String): List<User>`: tối đa 200 tài khoản; từ khóa được thoát ký tự regex.
  - `+setActivated(admin: User, user: User, activated: Boolean)`
  - `+setRole(admin: User, user: User, role: Role)`
  - `+deleteUser(admin: User, user: User)`: gỡ khỏi nhóm qua `GroupControl.removeUserFromGroup`, xóa `Notification` của người đó.
  - `-isLastActiveAdmin(user: User): Boolean`: user là admin đang hoạt động và hệ thống chỉ còn ≤ 1 admin đang hoạt động.
  - Ràng buộc: kiểm tra `userId` hợp lệ; thao tác làm mất quyền quản trị (khóa, hạ quyền) hoặc xóa bị từ chối khi đối tượng là chính `admin` (`00925`) hoặc là admin đang hoạt động cuối cùng (`00926`).
- **Lớp liên quan:** `User`, `Notification`, `GroupControl`. **Use Case:** UC54–UC57.

#### C16. SystemMonitorControl `<<control>>`
- **Phương thức:**
  - `+getOverview()`: đếm User, Group, Food, Category, Unit.
  - `+getLogs(limit: Integer): List<SystemLog>`: mặc định 100, tối đa 500.
- **Lớp liên quan:** `SystemLog`, `User`, `Group`, `Food`, `Category`, `Unit`. **Use Case:** UC51, UC58.

### 4.3. Entity

#### E01. User `<<entity>>`

| Thuộc tính | Kiểu | Vai trò nghiệp vụ |
|---|---|---|
| `-email` | String | Định danh đăng nhập, duy nhất |
| `-passwordHash` | String | Mật khẩu đã băm (bcrypt) |
| `-name` | String | Tên hiển thị (3–30 ký tự) |
| `-username` | String | Tên dùng để được thêm vào nhóm và phân công, duy nhất |
| `-gender` | Gender | Giới tính |
| `-birthDate` | Date | Ngày sinh |
| `-language` | String | Ngôn ngữ (`vn`, `en`, `tr`) |
| `-photoUrl` | String | Ảnh đại diện |
| `-role` | Role | `USER` / `ADMIN` (quản trị hệ thống) |
| `-isActivated` | Boolean | `false` = bị khóa |
| `-isVerified` | Boolean | Đã xác minh email |
| `-verificationCode` | String | Mã 6 số |
| `-verificationCodeExpires` | Date | Hạn mã (15 phút) |
| `-verificationAttempts` | Integer | Số lần nhập sai mã hiện tại (tối đa 5, đặt lại khi cấp mã mới) |
| `-pushToken` | String | Địa chỉ nhận push của thiết bị |

- **Phương thức:** `+checkPassword(password: String): Boolean`, `+issueVerificationCode(): String` (đặt lại `verificationAttempts`), `+verifyCode(code: String): Boolean` (sai thì tăng `verificationAttempts`, đủ 5 lần thì hủy mã), `+isAdmin(): Boolean`, `+isActiveAdmin(): Boolean` (`role = ADMIN` và `isActivated`).
- **Lớp liên quan:** `Group`, `ShoppingList`, `Notification`, `SystemLog`, `Food`. **Use Case:** gần như mọi Use Case (UC01–UC09, UC10–UC14, UC26, UC50, UC54–UC57, …).

#### E02. Group `<<entity>>`
- **Thuộc tính:** `-createdAt: Date`. Trưởng nhóm và thành viên được biểu diễn bằng association, không phải thuộc tính.
- **Phương thức:** `+isLeader(user: User): Boolean`, `+hasMember(user: User): Boolean`, `+addMember(user: User)`, `+removeMember(user: User)`.
- **Lớp liên quan:** `User`; là tổng thể (composition) của `Food`, `ShoppingList`, `MealPlan`, `Recipe`, `Activity` (xóa nhóm trống thì xóa toàn bộ, kéo theo `FridgeItem`, `ShoppingTask`). **Use Case:** UC09–UC14, UC57, mọi Use Case có kiểm tra quyền trưởng nhóm.

#### E03. Category `<<entity>>` / E04. Unit `<<entity>>`
- **Thuộc tính:** `-name: String` (duy nhất toàn hệ thống).
- **Ràng buộc:** không xóa được khi còn `Food` tham chiếu, bảo đảm multiplicity `Food → Category [1]`, `Food → Unit [1]`.
- **Lớp liên quan:** `Food`. **Use Case:** UC52/UC53, UC15–UC18.

#### E05. Food `<<entity>>`
- **Thuộc tính:** `-name: String` (duy nhất trong nhóm), `-imageUrl: String`.
- **Phương thức:** `+isCreatedBy(user: User): Boolean`.
- **Lớp liên quan:** `Category`, `Unit`, `Group`, `User` (người tạo), `FridgeItem`, `ShoppingTask`, `MealPlan`, `Recipe`, `Activity`. **Use Case:** UC15–UC19, UC22, UC31, UC36, UC41, UC45.

#### E06. FridgeItem `<<entity>>`

| Thuộc tính | Kiểu | Vai trò |
|---|---|---|
| `-quantity` | Real | Số lượng còn |
| `-useWithin` | Integer | Số ngày dùng được kể từ lúc cho vào |
| `-startDate` | Date | Ngày cho vào tủ |
| `-expiredDate` | Date | `startDate + useWithin` |
| `-location` | String | Vị trí (ngăn mát, ngăn đá…) |
| `-note` | String | Ghi chú |
| `-notifiedAt` | Date [0..1] | Thời điểm đã nhắc hết hạn (đặt lại khi đổi hạn) |

- **Phương thức:** `+computeExpiredDate(): Date`, `+daysLeft(): Integer`, `+isExpiringWithin(days: Integer): Boolean`, `+reduceQuantity(newQuantity: Real): Real` (trả về lượng đã dùng).
- **Lớp liên quan:** `Food`, `Group`, `User`. **Use Case:** UC20–UC26, UC45, UC46, UC47.

#### E07. ShoppingList `<<entity>>`
- **Thuộc tính:** `-name: String`, `-note: String`, `-date: Date`.
- **Phương thức:** `+assignTo(user: User)`, `+isAssignedTo(user: User): Boolean`.
- **Lớp liên quan:** `Group`, `User` (người tạo, người được giao), `ShoppingTask`. **Use Case:** UC27–UC34, UC47.

#### E08. ShoppingTask `<<entity>>`
- **Thuộc tính:** `-quantity: String` (dạng chữ, ví dụ "2 bó"), `-done: Boolean`, `-doneAt: Date [0..1]`.
- **Phương thức:** `+markDone(user: User)`, `+unmark()`.
- **Lớp liên quan:** `ShoppingList`, `Food`, `User` (người đánh dấu). **Use Case:** UC27, UC31–UC34, UC47.

#### E09. MealPlan `<<entity>>`
- **Thuộc tính:** `-meal: MealType`, `-date: Date` (trường `timestamp` trong code).
- **Lớp liên quan:** `Food`, `Group`, `User` (người tạo). **Use Case:** UC35–UC38.

#### E10. Recipe `<<entity>>`
- **Thuộc tính:** `-name: String`, `-description: String`, `-htmlContent: String`, `-favorite: Boolean`.
- **Phương thức:** `+toggleFavorite()`, `+isCreatedBy(user: User): Boolean`.
- **Lớp liên quan:** `Food`, `Group`, `User`. **Use Case:** UC39–UC46.

#### E11. Activity `<<entity>>`
- **Thuộc tính:** `-type: ActivityType`, `-foodName: String` (lưu tên tại thời điểm ghi để vẫn thống kê được khi thực phẩm đã bị xóa), `-quantity: Real`, `-date: Date`.
- **Lớp liên quan:** `Group`, `Food` [0..1], `User` [0..1], `ShoppingTask` [0..1] (món đã sinh ra bản ghi `PURCHASE`; bỏ tick thì xóa đúng bản ghi đó, xóa món thì bản ghi vẫn giữ). **Use Case:** UC23, UC24, UC34 (ghi, xóa), UC47 (đọc).

#### E12. Notification `<<entity>>`
- **Thuộc tính:** `-title: String`, `-body: String`, `-data: Map` (`type`: shopping/meal/fridge, `listId`, `screen`, `date`), `-readAt: Date [0..1]`, `-createdAt: Date` (tự hết hạn sau 30 ngày).
- **Phương thức:** `+markRead()`, `+isRead(): Boolean`.
- **Lớp liên quan:** `User`. **Use Case:** UC26, UC28–UC31, UC36, UC37, UC48–UC50.

#### E13. SystemLog `<<entity>>`
- **Thuộc tính:** `-method: String`, `-path: String`, `-statusCode: Integer`, `-resultCode: String`, `-ip: String`, `-createdAt: Date`.
- **Lớp liên quan:** `User` [0..1]. **Use Case:** UC58.

#### E14. ChatMessage `<<entity>>`
- **Thuộc tính:** `-role: ChatRole`, `-content: String` (≤ 4000 ký tự).
- **Ghi chú:** chỉ lưu trên thiết bị (40 tin gần nhất), backend không lưu.
- **Lớp liên quan:** `ChatUI`, `ChatAssistantControl`. **Use Case:** UC46.

---

## 5. Bảng ánh xạ Use Case và Class

| Use Case | Boundary | Control | Entity | Luồng tương tác chính |
|---|---|---|---|---|
| UC01 Đăng ký tài khoản | RegisterUI, EmailGateway | AuthControl | User | RegisterUI → AuthControl.register → tạo User, User.issueVerificationCode → EmailGateway |
| UC02 Xác minh email | VerifyEmailUI | AuthControl | User | VerifyEmailUI → AuthControl.verifyEmail → User.verifyCode (sai: tăng verificationAttempts, đủ 5 lần thì hủy mã) → cấp phiên |
| UC03 Gửi mã xác thực | VerifyEmailUI, EmailGateway | AuthControl | User | → AuthControl.sendVerificationCode → User.issueVerificationCode (đặt lại bộ đếm) → EmailGateway |
| UC04 Đăng nhập | LoginUI | AuthControl | User | LoginUI → AuthControl.login → User.checkPassword (trước, lỗi chung khi sai email/mật khẩu) → isActivated / isVerified |
| UC05 Đăng xuất | ProfileUI | AuthControl | User | → AuthControl.logout → xóa phiên và pushToken |
| UC06 Xem thông tin cá nhân | ProfileUI | ProfileControl | User | → getProfile |
| UC07 Cập nhật hồ sơ cá nhân | ProfileUI | ProfileControl | User | → updateProfile (kiểm tra username trùng) |
| UC08 Đổi mật khẩu | ProfileUI | ProfileControl | User | → changePassword → User.checkPassword |
| UC09 Xóa tài khoản | ProfileUI | ProfileControl, GroupControl | User, Group, ShoppingList, Notification (+ dữ liệu nhóm khi nhóm trống) | → deleteAccount → GroupControl.removeUserFromGroup → xóa Notification của user → xóa User |
| UC10 Tạo nhóm gia đình | GroupUI | GroupControl | User, Group | → createGroup → Group (leader = user) |
| UC11 Xem thành viên nhóm | GroupUI | GroupControl | Group, User | → getMembers |
| UC12 Rời nhóm | GroupUI | GroupControl | Group, User, ShoppingList (+ dữ liệu nhóm khi nhóm trống) | → leaveGroup → removeUserFromGroup → Group.removeMember → chuyển ShoppingList cho trưởng nhóm hoặc deleteGroupData |
| UC13 Thêm thành viên vào nhóm | GroupUI | GroupControl | Group, User | → addMember → Group.isLeader, Group.addMember |
| UC14 Xóa thành viên khỏi nhóm | GroupUI | GroupControl | Group, User | → removeMember → Group.isLeader, Group.removeMember |
| UC15 Xem danh sách thực phẩm | FoodUI | FoodControl | Food, Category, Unit | → searchFoods |
| UC16 Tìm kiếm, lọc thực phẩm | FoodUI | FoodControl | Food, Category | → searchFoods(keyword, category) |
| UC17 Thêm thực phẩm | FoodUI | FoodControl, CatalogControl | Food, Category, Unit, Group | FoodUI lấy danh mục/đơn vị từ CatalogControl → FoodControl.createFood |
| UC18 Sửa thực phẩm | FoodUI | FoodControl | Food, Category, Unit, Group | → updateFood → canEdit (Food.isCreatedBy / Group.isLeader) |
| UC19 Xóa thực phẩm | FoodUI | FoodControl | Food, Group, FridgeItem, ShoppingTask, MealPlan, Recipe | → deleteFood → canEdit → xóa dữ liệu phụ thuộc |
| UC20 Xem thực phẩm trong tủ lạnh | FridgeUI | FridgeControl | FridgeItem, Food, Category | → getItems |
| UC21 Tìm kiếm, lọc đồ trong tủ lạnh | FridgeUI | FridgeControl | FridgeItem, Food, Category | → getItems(keyword, category) |
| UC22 Thêm thực phẩm vào tủ lạnh | FridgeUI | FridgeControl | FridgeItem, Food | → addItem → FridgeItem.computeExpiredDate |
| UC23 Cập nhật thực phẩm trong tủ lạnh | FridgeUI | FridgeControl | FridgeItem, Food, Activity | → updateItem → FridgeItem.reduceQuantity → Activity(CONSUME) |
| UC24 Lấy thực phẩm ra khỏi tủ lạnh | FridgeUI | FridgeControl | FridgeItem, Food, Activity | → removeItem(reason) → Activity(CONSUME/WASTE) → xóa FridgeItem |
| UC25 Xem thực phẩm sắp hết hạn | HomeUI | FridgeControl | FridgeItem | → getItems / getExpiring → FridgeItem.isExpiringWithin |
| UC26 Nhắc nhở thực phẩm sắp hết hạn | ReminderScheduler, HomeUI (nhắc cục bộ) | ExpiryReminderControl, NotificationControl | FridgeItem, User, Notification | ReminderScheduler.onTick → runReminder → NotificationControl.notifyUsers |
| UC27 Xem danh sách mua sắm | ShoppingUI, HomeUI | ShoppingControl | ShoppingList, ShoppingTask, Food, User | → getLists(mineOnly) |
| UC28 Tạo danh sách mua sắm | ShoppingUI | ShoppingControl, NotificationControl | ShoppingList, Group, User, Notification | → createList → Group.isLeader, Group.hasMember → notifyUsers(người được giao) |
| UC29 Sửa danh sách mua sắm | ShoppingUI | ShoppingControl, NotificationControl | ShoppingList, Group, User, Notification | → updateList → ShoppingList.assignTo → notifyUsers(người cũ, người mới) |
| UC30 Xóa danh sách mua sắm | ShoppingUI | ShoppingControl, NotificationControl | ShoppingList, ShoppingTask, Notification | → deleteList (xóa kèm ShoppingTask) → đánh dấu đọc thông báo cũ → notifyUsers |
| UC31 Thêm món cần mua | ShoppingUI | ShoppingControl, NotificationControl | ShoppingTask, ShoppingList, Food, Notification | → addTasks → notifyUsers |
| UC32 Sửa món cần mua | ShoppingUI | ShoppingControl | ShoppingTask, ShoppingList, Food | → updateTask |
| UC33 Xóa món cần mua | ShoppingUI | ShoppingControl | ShoppingTask, ShoppingList | → deleteTask |
| UC34 Đánh dấu món đã mua | ShoppingUI | ShoppingControl | ShoppingTask, ShoppingList, Group, Activity | → markTaskDone → ShoppingList.isAssignedTo / Group.isLeader → ShoppingTask.markDone → tạo Activity(PURCHASE, task) / unmark → xóa Activity(PURCHASE, task); ShoppingUI.offerPutIntoFridge → FridgeUI (UC22) |
| UC35 Xem kế hoạch bữa ăn | MealPlanUI, HomeUI | MealPlanControl | MealPlan, Food | → getPlans(from, to) (ngày theo giờ VN) |
| UC36 Thêm bữa ăn vào kế hoạch | MealPlanUI | MealPlanControl, NotificationControl | MealPlan, Food, Group, Notification | → createPlan → Group.isLeader → notifyUsers(thành viên khác) |
| UC37 Sửa bữa ăn | MealPlanUI | MealPlanControl, NotificationControl | MealPlan, Food, Group, Notification | → updatePlan → notifyUsers |
| UC38 Xóa bữa ăn | MealPlanUI | MealPlanControl | MealPlan, Group | → deletePlan (chỉ phát sự kiện làm mới) |
| UC39 Xem danh sách công thức | RecipeUI | RecipeControl | Recipe, Food | → getRecipes(food, keyword) |
| UC40 Xem chi tiết công thức | RecipeUI | RecipeControl | Recipe, Food | Hiển thị Recipe đã tải (HTML) |
| UC41 Thêm công thức | RecipeUI | RecipeControl | Recipe, Food, Group | → createRecipe |
| UC42 Sửa công thức | RecipeUI | RecipeControl | Recipe, Food, Group | → updateRecipe → canEdit (Recipe.isCreatedBy / Group.isLeader) |
| UC43 Xóa công thức | RecipeUI | RecipeControl | Recipe, Group | → deleteRecipe → canEdit (Recipe.isCreatedBy / Group.isLeader) |
| UC44 Đánh dấu công thức yêu thích | RecipeUI | RecipeControl | Recipe | → toggleFavorite → Recipe.toggleFavorite |
| UC45 Gợi ý món ăn từ tủ lạnh | SuggestUI | SuggestionControl | FridgeItem, Recipe, Food | → suggestFromFridge → FridgeItem.daysLeft; findFoodsWithoutRecipe |
| UC46 Hỏi trợ lý AI Bếp Nhỏ | ChatUI, ClaudeGateway, RealtimeChannel | ChatAssistantControl | ChatMessage, FridgeItem, Recipe, User | ChatUI → ask → checkRateLimit, buildFamilyContext → ClaudeGateway.streamReply → RealtimeChannel(`chat:delta`) → ChatUI |
| UC47 Xem thống kê, báo cáo | StatsUI | StatisticsControl | Activity, FridgeItem, ShoppingList, ShoppingTask | → getStatistics(from, to) (ngày theo giờ VN) |
| UC48 Xem thông báo | NotificationUI, RealtimeChannel | NotificationControl | Notification | → listNotifications; nhận sự kiện `notification` |
| UC49 Đánh dấu thông báo đã đọc | NotificationUI | NotificationControl | Notification | → markRead / markAllRead → Notification.markRead |
| UC50 Gửi thông báo cho thành viên | ExpoPushGateway, RealtimeChannel | NotificationControl | Notification, User | notifyUsers → tạo Notification → RealtimeChannel.emitToUsers → ExpoPushGateway.sendPush |
| UC51 Xem tổng quan hệ thống | AdminUI | SystemMonitorControl | User, Group, Food, Category, Unit | → getOverview |
| UC52 Quản lý danh mục thực phẩm | AdminUI | CatalogControl | Category, Food | → get/create/rename/deleteCategory (xóa: kiểm tra Food tham chiếu) |
| UC53 Quản lý đơn vị tính | AdminUI | CatalogControl | Unit, Food | → get/create/rename/deleteUnit (xóa: kiểm tra Food tham chiếu) |
| UC54 Xem, tìm kiếm tài khoản | AdminUI | AccountAdminControl | User | → searchUsers (thoát regex) |
| UC55 Khóa / mở khóa tài khoản | AdminUI | AccountAdminControl | User | → setActivated → chặn tự khóa, isLastActiveAdmin |
| UC56 Cấp / thu hồi quyền quản trị | AdminUI | AccountAdminControl | User | → setRole → chặn tự hạ quyền, isLastActiveAdmin |
| UC57 Xóa tài khoản người dùng | AdminUI | AccountAdminControl, GroupControl | User, Group, ShoppingList, Notification (+ dữ liệu nhóm khi nhóm trống) | → deleteUser → chặn tự xóa, isLastActiveAdmin → GroupControl.removeUserFromGroup → xóa Notification → xóa User |
| UC58 Xem nhật ký hệ thống | AdminUI | SystemMonitorControl | SystemLog, User | → getLogs |

**Kiểm tra bao phủ:**
- 58/58 Use Case đều có đủ cả ba loại lớp B, C, E.
- Lớp nào cũng tham gia ít nhất một Use Case.

---

## 6. Sơ đồ lớp phân tích tổng quan

Sơ đồ tổng quan chỉ hiện tên lớp và stereotype để thấy cấu trúc ba tầng B–C–E. Thuộc tính và phương thức có ở các sơ đồ chi tiết (mục 7).

```plantuml
@startuml
' Sơ đồ lớp phân tích tổng quan - Đi chợ tiện lợi
title Sơ đồ lớp phân tích tổng quan – Hệ thống Đi chợ tiện lợi
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam linetype ortho
skinparam nodesep 25
skinparam ranksep 70
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide members

package "Boundary" {
  class LoginUI <<boundary>>
  class RegisterUI <<boundary>>
  class VerifyEmailUI <<boundary>>
  class ProfileUI <<boundary>>
  class GroupUI <<boundary>>
  class FoodUI <<boundary>>
  class FridgeUI <<boundary>>
  class HomeUI <<boundary>>
  class ShoppingUI <<boundary>>
  class MealPlanUI <<boundary>>
  class RecipeUI <<boundary>>
  class SuggestUI <<boundary>>
  class ChatUI <<boundary>>
  class StatsUI <<boundary>>
  class NotificationUI <<boundary>>
  class AdminUI <<boundary>>
  class ReminderScheduler <<boundary>>
  class EmailGateway <<boundary>>
  class ExpoPushGateway <<boundary>>
  class ClaudeGateway <<boundary>>
  class RealtimeChannel <<boundary>>
}

package "Control" {
  class AuthControl <<control>>
  class ProfileControl <<control>>
  class GroupControl <<control>>
  class FoodControl <<control>>
  class CatalogControl <<control>>
  class FridgeControl <<control>>
  class ExpiryReminderControl <<control>>
  class ShoppingControl <<control>>
  class MealPlanControl <<control>>
  class RecipeControl <<control>>
  class SuggestionControl <<control>>
  class ChatAssistantControl <<control>>
  class StatisticsControl <<control>>
  class NotificationControl <<control>>
  class AccountAdminControl <<control>>
  class SystemMonitorControl <<control>>
}

package "Entity" {
  class User <<entity>>
  class Group <<entity>>
  class Category <<entity>>
  class Unit <<entity>>
  class Food <<entity>>
  class FridgeItem <<entity>>
  class ShoppingList <<entity>>
  class ShoppingTask <<entity>>
  class MealPlan <<entity>>
  class Recipe <<entity>>
  class Activity <<entity>>
  class Notification <<entity>>
  class SystemLog <<entity>>
  class ChatMessage <<entity>>
}

' ===== Boundary -> Control =====
LoginUI ..> AuthControl
RegisterUI ..> AuthControl
VerifyEmailUI ..> AuthControl
ProfileUI ..> ProfileControl
GroupUI ..> GroupControl
FoodUI ..> FoodControl
FridgeUI ..> FridgeControl
HomeUI ..> FridgeControl
ShoppingUI ..> ShoppingControl
MealPlanUI ..> MealPlanControl
RecipeUI ..> RecipeControl
SuggestUI ..> SuggestionControl
ChatUI ..> ChatAssistantControl
StatsUI ..> StatisticsControl
NotificationUI ..> NotificationControl
AdminUI ..> SystemMonitorControl
AdminUI ..> CatalogControl
AdminUI ..> AccountAdminControl
ReminderScheduler ..> ExpiryReminderControl

' ===== Control -> Boundary hệ thống ngoài =====
AuthControl ..> EmailGateway
NotificationControl ..> ExpoPushGateway
NotificationControl ..> RealtimeChannel
ChatAssistantControl ..> ClaudeGateway

' ===== Control -> Control =====
ProfileControl ..> GroupControl : gỡ khỏi nhóm
AccountAdminControl ..> GroupControl
ExpiryReminderControl ..> NotificationControl
ShoppingControl ..> NotificationControl
MealPlanControl ..> NotificationControl

' ===== Control -> Entity (chính) =====
AuthControl ..> User
ProfileControl ..> User
GroupControl ..> Group
FoodControl ..> Food
CatalogControl ..> Category
CatalogControl ..> Unit
FridgeControl ..> FridgeItem
FridgeControl ..> Activity
ExpiryReminderControl ..> FridgeItem
ShoppingControl ..> ShoppingList
ShoppingControl ..> Activity
MealPlanControl ..> MealPlan
RecipeControl ..> Recipe
SuggestionControl ..> FridgeItem
SuggestionControl ..> Recipe
ChatAssistantControl ..> ChatMessage
StatisticsControl ..> Activity
NotificationControl ..> Notification
AccountAdminControl ..> User
SystemMonitorControl ..> SystemLog

' ===== Entity - Entity =====
Group "0..1" o-- "1..*" User : thành viên
Group "0..1" --> "1" User : trưởng nhóm
Group "1" *-- "0..*" Food : sở hữu
Group "1" *-- "0..*" ShoppingList
Group "1" *-- "0..*" MealPlan
Group "1" *-- "0..*" Recipe
Group "1" *-- "0..*" Activity
Food "0..*" --> "1" Category
Food "0..*" --> "1" Unit
Food "1" *-- "0..1" FridgeItem
ShoppingList "1" *-- "0..*" ShoppingTask
ShoppingTask "0..*" --> "1" Food
ShoppingList "0..*" --> "1" User : người được giao
MealPlan "0..*" --> "1" Food
Recipe "0..*" --> "1" Food
Recipe "0..*" --> "0..1" User : người tạo
Activity "0..*" --> "0..1" Food
Activity "0..*" --> "0..1" ShoppingTask : món đã mua
Notification "0..*" --> "1" User : người nhận
SystemLog "0..*" --> "0..1" User
@enduml
```

---

## 7. Sơ đồ lớp phân tích chi tiết

### 7.1. Phân hệ Tài khoản & Xác thực (UC01–UC09)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Tài khoản & Xác thực
title Phân hệ Tài khoản & Xác thực (UC01–UC09)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class LoginUI <<boundary>> {
    -email: String
    -password: String
    +submitLogin()
    +openVerifyEmail()
  }
  class RegisterUI <<boundary>> {
    -name: String
    -email: String
    -password: String
    +submitRegister()
  }
  class VerifyEmailUI <<boundary>> {
    -code: String
    -confirmToken: String
    +submitCode()
    +resendCode()
  }
  class ProfileUI <<boundary>> {
    +showProfile()
    +submitProfileChanges()
    +submitChangePassword()
    +confirmDeleteAccount()
    +logout()
  }
  class EmailGateway <<boundary>> {
    +sendVerificationCode(email: String, code: String): Boolean
  }
}

package "Control" {
  class AuthControl <<control>> {
    -maxVerifyAttempts: Integer = 5
    -codeLifetime: Duration = 15 phút
    +register(name: String, email: String, password: String): User
    +sendVerificationCode(email: String)
    +verifyEmail(code: String, confirmToken: String): User
    +login(email: String, password: String): User
    +logout(user: User)
  }
  class ProfileControl <<control>> {
    +getProfile(user: User): User
    +updateProfile(user: User, name: String, username: String, gender: Gender, birthDate: Date, language: String, photo: Image)
    +changePassword(user: User, oldPassword: String, newPassword: String)
    +deleteAccount(user: User)
  }
  class GroupControl <<control>> {
    +removeUserFromGroup(user: User)
  }
}

package "Entity" {
  class User <<entity>> {
    -email: String
    -passwordHash: String
    -name: String
    -username: String
    -gender: Gender
    -birthDate: Date
    -language: String
    -photoUrl: String
    -role: Role
    -isActivated: Boolean
    -isVerified: Boolean
    -verificationCode: String
    -verificationCodeExpires: Date
    -verificationAttempts: Integer
    -pushToken: String
    +checkPassword(password: String): Boolean
    +issueVerificationCode(): String
    +verifyCode(code: String): Boolean
    +isAdmin(): Boolean
    +isActiveAdmin(): Boolean
  }
  class Group <<entity>> {
    -createdAt: Date
    +isLeader(user: User): Boolean
    +removeMember(user: User)
  }
  class Notification <<entity>>
  enum Role {
    USER
    ADMIN
  }
  enum Gender {
    MALE
    FEMALE
    OTHER
  }
}

LoginUI ..> AuthControl
RegisterUI ..> AuthControl
VerifyEmailUI ..> AuthControl
ProfileUI ..> AuthControl : đăng xuất
ProfileUI ..> ProfileControl
LoginUI ..> VerifyEmailUI : <<navigate>>\n[chưa xác minh]
RegisterUI ..> VerifyEmailUI : <<navigate>>

AuthControl ..> User
AuthControl ..> EmailGateway
ProfileControl ..> User
ProfileControl ..> Notification : xóa khi xóa tài khoản
ProfileControl ..> GroupControl : gỡ khỏi nhóm
GroupControl ..> Group

User ..> Role
User ..> Gender
Group "0..1" o-- "1..*" User : thành viên
Group "0..1" --> "1" User : trưởng nhóm
Notification "0..*" --> "1" User : người nhận

note right of AuthControl
  login: so mật khẩu trước; sai email hay
  sai mật khẩu đều trả cùng lỗi 00045.
  verifyEmail: sai 5 lần thì hủy mã (00922).
end note
@enduml
```

### 7.2. Phân hệ Nhóm gia đình (UC10–UC14)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Nhóm gia đình
title Phân hệ Nhóm gia đình (UC10–UC14)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class GroupUI <<boundary>> {
    -username: String
    +createGroup()
    +showMembers()
    +addMember(username: String)
    +removeMember(username: String)
    +leaveGroup()
  }
}

package "Control" {
  class GroupControl <<control>> {
    +createGroup(user: User): Group
    +getMembers(user: User): List<User>
    +addMember(leader: User, username: String)
    +removeMember(leader: User, username: String)
    +leaveGroup(user: User)
    +removeUserFromGroup(user: User)
    -deleteGroupData(group: Group)
  }
}

package "Entity" {
  class Group <<entity>> {
    -createdAt: Date
    +isLeader(user: User): Boolean
    +hasMember(user: User): Boolean
    +addMember(user: User)
    +removeMember(user: User)
  }
  class User <<entity>> {
    -name: String
    -username: String
    -email: String
    -photoUrl: String
  }
  class Food <<entity>>
  class FridgeItem <<entity>>
  class ShoppingList <<entity>>
  class ShoppingTask <<entity>>
  class MealPlan <<entity>>
  class Recipe <<entity>>
  class Activity <<entity>>
}

GroupUI ..> GroupControl
GroupControl ..> Group
GroupControl ..> User
GroupControl ..> ShoppingList : chuyển cho trưởng nhóm
GroupControl ..> Food : xóa khi nhóm trống
GroupControl ..> FridgeItem : xóa khi nhóm trống
GroupControl ..> ShoppingTask : xóa khi nhóm trống
GroupControl ..> MealPlan : xóa khi nhóm trống
GroupControl ..> Recipe : xóa khi nhóm trống
GroupControl ..> Activity : xóa khi nhóm trống

Group "0..1" o-- "1..*" User : thành viên
Group "0..1" --> "1" User : trưởng nhóm
Group "1" *-- "0..*" Food
Group "1" *-- "0..*" ShoppingList
Group "1" *-- "0..*" MealPlan
Group "1" *-- "0..*" Recipe
Group "1" *-- "0..*" Activity
Food "1" *-- "0..1" FridgeItem
ShoppingList "1" *-- "0..*" ShoppingTask

note right of GroupControl
  - createGroup: chỉ khi user chưa có nhóm
  - addMember: chỉ trưởng nhóm; người được thêm
    phải chưa thuộc nhóm nào (tìm theo username)
  - leaveGroup: trưởng nhóm chỉ rời được khi nhóm
    chỉ còn mình; gọi removeUserFromGroup
  - removeUserFromGroup (rời nhóm, xóa tài khoản):
    nhóm còn người: chuyển quyền trưởng nhóm nếu cần,
    chuyển ShoppingList của user cho trưởng nhóm;
    nhóm trống: deleteGroupData rồi xóa nhóm
  - removeMember (UC14) không chuyển ShoppingList
end note
@enduml
```

### 7.3. Phân hệ Thực phẩm (UC15–UC19)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Thực phẩm
title Phân hệ Thực phẩm (UC15–UC19)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class FoodUI <<boundary>> {
    -keyword: String
    -category: String
    +search()
    +submitFood()
    +deleteFood()
  }
}

package "Control" {
  class FoodControl <<control>> {
    +searchFoods(user: User, keyword: String, category: String): List<Food>
    +createFood(user: User, name: String, categoryName: String, unitName: String, image: Image): Food
    +updateFood(user: User, name: String, newName: String, newCategory: String, newUnit: String, image: Image): Food
    +deleteFood(user: User, name: String)
    -canEdit(user: User, food: Food): Boolean
  }
  class CatalogControl <<control>> {
    +getCategories(): List<Category>
    +getUnits(): List<Unit>
  }
}

package "Entity" {
  class Food <<entity>> {
    -name: String
    -imageUrl: String
    +isCreatedBy(user: User): Boolean
  }
  class Category <<entity>> {
    -name: String
  }
  class Unit <<entity>> {
    -name: String
  }
  class Group <<entity>> {
    +isLeader(user: User): Boolean
  }
  class User <<entity>>
  class FridgeItem <<entity>>
  class ShoppingTask <<entity>>
  class MealPlan <<entity>>
  class Recipe <<entity>>
}

FoodUI ..> FoodControl
FoodUI ..> CatalogControl : chọn danh mục, đơn vị
FoodControl ..> Food
FoodControl ..> Category
FoodControl ..> Unit
FoodControl ..> Group : kiểm tra trưởng nhóm
FoodControl ..> FridgeItem : xóa theo
FoodControl ..> ShoppingTask : xóa theo
FoodControl ..> MealPlan : xóa theo
FoodControl ..> Recipe : xóa theo
CatalogControl ..> Category
CatalogControl ..> Unit

Group "1" *-- "0..*" Food : sở hữu
Food "0..*" --> "1" Category
Food "0..*" --> "1" Unit
Food "0..*" --> "0..1" User : người tạo
Food "1" *-- "0..1" FridgeItem
ShoppingTask "0..*" --> "1" Food
MealPlan "0..*" --> "1" Food
Recipe "0..*" --> "1" Food

note bottom of Food
  Tên thực phẩm duy nhất trong mỗi nhóm.
  Chỉ người tạo hoặc trưởng nhóm được sửa/xóa.
end note
@enduml
```

### 7.4. Phân hệ Tủ lạnh & Nhắc hạn dùng (UC20–UC26)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Tủ lạnh & Nhắc hạn dùng
title Phân hệ Tủ lạnh & Nhắc hạn dùng (UC20–UC26)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class FridgeUI <<boundary>> {
    -keyword: String
    -category: String
    +showItems()
    +filter()
    +submitItem()
    +markUsedUp()
    +markWasted()
    +removeItem()
  }
  class HomeUI <<boundary>> {
    +showExpiringItems()
    +scheduleLocalExpiryReminders()
  }
  class ReminderScheduler <<boundary>> {
    -interval: Duration = 1 giờ
    +onTick()
  }
}

package "Control" {
  class FridgeControl <<control>> {
    +getItems(user: User, keyword: String, category: String): List<FridgeItem>
    +addItem(user: User, foodName: String, quantity: Real, useWithin: Integer, location: String, note: String): FridgeItem
    +updateItem(user: User, item: FridgeItem, quantity: Real, useWithin: Integer, foodName: String, location: String, note: String)
    +removeItem(user: User, foodName: String, reason: ActivityType [0..1])
    +getExpiring(user: User, days: Integer): List<FridgeItem>
  }
  class ExpiryReminderControl <<control>> {
    -remindDays: Integer = 3
    +runReminder(): Integer
  }
  class NotificationControl <<control>> {
    +notifyUsers(users: List<User>, title: String, body: String, data: Map)
  }
}

package "Entity" {
  class FridgeItem <<entity>> {
    -quantity: Real
    -useWithin: Integer
    -startDate: Date
    -expiredDate: Date
    -location: String
    -note: String
    -notifiedAt: Date [0..1]
    +computeExpiredDate(): Date
    +daysLeft(): Integer
    +isExpiringWithin(days: Integer): Boolean
    +reduceQuantity(newQuantity: Real): Real
  }
  class Food <<entity>> {
    -name: String
  }
  class Group <<entity>>
  class User <<entity>>
  class Activity <<entity>> {
    -type: ActivityType
    -foodName: String
    -quantity: Real
    -date: Date
  }
  enum ActivityType {
    PURCHASE
    CONSUME
    WASTE
  }
}

FridgeUI ..> FridgeControl
HomeUI ..> FridgeControl
ReminderScheduler ..> ExpiryReminderControl
FridgeControl ..> FridgeItem
FridgeControl ..> Food
FridgeControl ..> Activity : ghi CONSUME / WASTE
ExpiryReminderControl ..> FridgeItem
ExpiryReminderControl ..> User : thành viên nhóm
ExpiryReminderControl ..> NotificationControl : <<include>> UC50

Food "1" *-- "0..1" FridgeItem
Group "1" -- "0..*" FridgeItem
FridgeItem "0..*" --> "0..1" User : người thêm
Group "1" *-- "0..*" Activity
Activity "0..*" --> "0..1" Food
Activity "0..*" --> "0..1" User
Activity ..> ActivityType
Group "0..1" o-- "1..*" User : thành viên
@enduml
```

### 7.5. Phân hệ Mua sắm (UC27–UC34)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Mua sắm
title Phân hệ Mua sắm (UC27–UC34)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class ShoppingUI <<boundary>> {
    +showLists()
    +submitList()
    +deleteList()
    +submitTask()
    +deleteTask()
    +toggleTaskDone()
    +offerPutIntoFridge()
  }
  class FridgeUI <<boundary>> {
    +submitItem()
  }
  class RealtimeChannel <<boundary>> {
    +emitToUsers(users: List<User>, event: String, payload: Map)
  }
}

package "Control" {
  class ShoppingControl <<control>> {
    +getLists(user: User, mineOnly: Boolean): List<ShoppingList>
    +createList(leader: User, name: String, assignee: String, date: Date, note: String): ShoppingList
    +updateList(leader: User, list: ShoppingList, name: String, assignee: String, date: Date, note: String)
    +deleteList(leader: User, list: ShoppingList)
    +addTasks(leader: User, list: ShoppingList, items: List<ShoppingTask>)
    +updateTask(leader: User, task: ShoppingTask, foodName: String, quantity: String)
    +deleteTask(leader: User, task: ShoppingTask)
    +markTaskDone(user: User, task: ShoppingTask, done: Boolean)
  }
  class NotificationControl <<control>> {
    +notifyUsers(users: List<User>, title: String, body: String, data: Map)
  }
}

package "Entity" {
  class ShoppingList <<entity>> {
    -name: String
    -note: String
    -date: Date
    +assignTo(user: User)
    +isAssignedTo(user: User): Boolean
  }
  class ShoppingTask <<entity>> {
    -quantity: String
    -done: Boolean
    -doneAt: Date [0..1]
    +markDone(user: User)
    +unmark()
  }
  class Food <<entity>> {
    -name: String
  }
  class Group <<entity>> {
    +isLeader(user: User): Boolean
    +hasMember(user: User): Boolean
  }
  class User <<entity>> {
    -name: String
    -username: String
  }
  class Activity <<entity>> {
    -type: ActivityType
    -foodName: String
    -quantity: Real
    -date: Date
  }
}

ShoppingUI ..> ShoppingControl
ShoppingUI ..> FridgeUI : <<navigate>>\n"Cho vào tủ" (UC22)
ShoppingControl ..> ShoppingList
ShoppingControl ..> ShoppingTask
ShoppingControl ..> Food
ShoppingControl ..> Group : kiểm tra quyền
ShoppingControl ..> Activity : ghi / xóa PURCHASE
ShoppingControl ..> NotificationControl : <<include>> UC50
ShoppingControl ..> RealtimeChannel : shopping:changed

Group "1" *-- "0..*" ShoppingList
ShoppingList "1" *-- "0..*" ShoppingTask
ShoppingTask "0..*" --> "1" Food
ShoppingList "0..*" --> "1" User : người tạo
ShoppingList "0..*" --> "1" User : người được giao
ShoppingTask "0..*" --> "0..1" User : người đánh dấu
Activity "0..*" --> "0..1" Food
Activity "0..*" --> "0..1" ShoppingTask : món đã mua

note right of ShoppingControl
  Tạo/sửa/xóa danh sách và món: chỉ trưởng nhóm.
  markTaskDone: người được giao hoặc trưởng nhóm.
  Người được giao phải là thành viên nhóm.
  Tick: tạo Activity(PURCHASE, task);
  bỏ tick: xóa Activity(PURCHASE, task);
  trạng thái không đổi thì không ghi gì.
  Xóa món / danh sách vẫn giữ Activity.
end note
@enduml
```

### 7.6. Phân hệ Kế hoạch bữa ăn (UC35–UC38)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Kế hoạch bữa ăn
title Phân hệ Kế hoạch bữa ăn (UC35–UC38)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class MealPlanUI <<boundary>> {
    -weekStart: Date
    +showWeek()
    +submitMeal()
    +deleteMeal()
  }
  class HomeUI <<boundary>> {
    +showTodayMeals()
  }
  class RealtimeChannel <<boundary>> {
    +emitToUsers(users: List<User>, event: String, payload: Map)
  }
}

package "Control" {
  class MealPlanControl <<control>> {
    +getPlans(user: User, from: Date, to: Date): List<MealPlan>
    +createPlan(leader: User, foodName: String, date: Date, meal: MealType): MealPlan
    +updatePlan(leader: User, plan: MealPlan, foodName: String, date: Date, meal: MealType)
    +deletePlan(leader: User, plan: MealPlan)
  }
  class NotificationControl <<control>> {
    +notifyUsers(users: List<User>, title: String, body: String, data: Map)
  }
}

package "Entity" {
  class MealPlan <<entity>> {
    -meal: MealType
    -date: Date
  }
  enum MealType {
    SANG
    TRUA
    TOI
  }
  class Food <<entity>> {
    -name: String
  }
  class Group <<entity>> {
    +isLeader(user: User): Boolean
  }
  class User <<entity>>
}

MealPlanUI ..> MealPlanControl
HomeUI ..> MealPlanControl
MealPlanControl ..> MealPlan
MealPlanControl ..> Food
MealPlanControl ..> Group : kiểm tra trưởng nhóm
MealPlanControl ..> NotificationControl : <<include>> UC50\n(thêm, sửa)
MealPlanControl ..> RealtimeChannel : meal:changed

MealPlan ..> MealType
MealPlan "0..*" --> "1" Food
Group "1" *-- "0..*" MealPlan
MealPlan "0..*" --> "0..1" User : người tạo

note right of MealPlanControl
  getPlans: đầu ngày from, cuối ngày to
  tính theo giờ Việt Nam (UTC+7).
end note
@enduml
```

### 7.7. Phân hệ Công thức, Gợi ý món & Trợ lý AI (UC39–UC46)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Công thức, Gợi ý & Trợ lý AI
title Phân hệ Công thức, Gợi ý món & Trợ lý AI (UC39–UC46)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class RecipeUI <<boundary>> {
    -keyword: String
    +showRecipes()
    +search()
    +showRecipeDetail()
    +submitRecipe()
    +deleteRecipe()
    +toggleFavorite()
  }
  class SuggestUI <<boundary>> {
    +showSuggestions()
    +openChat()
  }
  class ChatUI <<boundary>> {
    -history: List<ChatMessage>
    +sendQuestion(text: String)
    +showStreamingReply()
    +retry()
    +clearHistory()
  }
  class ClaudeGateway <<boundary>> {
    -model: String
    -effort: String
    -maxTokens: Integer = 16000
    +streamReply(systemPrompt: String, familyContext: String, messages: List<ChatMessage>): String
    +isConfigured(): Boolean
  }
  class RealtimeChannel <<boundary>> {
    +emitToUsers(users: List<User>, event: String, payload: Map)
  }
}

package "Control" {
  class RecipeControl <<control>> {
    +getRecipes(user: User, food: Food [0..1], keyword: String): List<Recipe>
    +createRecipe(user: User, foodName: String, name: String, description: String, htmlContent: String): Recipe
    +updateRecipe(user: User, recipe: Recipe, foodName: String, name: String, description: String, htmlContent: String)
    +deleteRecipe(user: User, recipe: Recipe)
    +toggleFavorite(user: User, recipe: Recipe)
    -canEdit(user: User, recipe: Recipe): Boolean
  }
  class SuggestionControl <<control>> {
    +suggestFromFridge(user: User): List<Recipe>
    +findFoodsWithoutRecipe(user: User): List<Food>
  }
  class ChatAssistantControl <<control>> {
    -maxHistory: Integer = 20
    -maxContentLength: Integer = 4000
    -limitPerWindow: Integer = 30
    +ask(user: User, history: List<ChatMessage>): String
    -validateHistory(history: List<ChatMessage>): Boolean
    -checkRateLimit(user: User): Boolean
    -buildFamilyContext(user: User): String
  }
}

package "Entity" {
  class Recipe <<entity>> {
    -name: String
    -description: String
    -htmlContent: String
    -favorite: Boolean
    +toggleFavorite()
    +isCreatedBy(user: User): Boolean
  }
  class Food <<entity>> {
    -name: String
    -imageUrl: String
  }
  class FridgeItem <<entity>> {
    -quantity: Real
    -expiredDate: Date
    -location: String
    +daysLeft(): Integer
  }
  class ChatMessage <<entity>> {
    -role: ChatRole
    -content: String
  }
  enum ChatRole {
    USER
    ASSISTANT
  }
  class Group <<entity>> {
    +isLeader(user: User): Boolean
  }
  class User <<entity>> {
    -name: String
  }
}

RecipeUI ..> RecipeControl
SuggestUI ..> SuggestionControl
SuggestUI ..> ChatUI : <<navigate>>
ChatUI ..> ChatAssistantControl
ChatUI "1" o-- "0..40" ChatMessage : lịch sử trên máy

RecipeControl ..> Recipe
RecipeControl ..> Food
RecipeControl ..> Group : kiểm tra trưởng nhóm
SuggestionControl ..> FridgeItem
SuggestionControl ..> Recipe
ChatAssistantControl ..> ChatMessage
ChatAssistantControl ..> FridgeItem : ngữ cảnh
ChatAssistantControl ..> Recipe : ngữ cảnh
ChatAssistantControl ..> User
ChatAssistantControl ..> ClaudeGateway
ChatAssistantControl ..> RealtimeChannel : chat:delta

ChatMessage ..> ChatRole
Recipe "0..*" --> "1" Food : nguyên liệu chính
Group "1" *-- "0..*" Recipe
Recipe "0..*" --> "0..1" User : người tạo
Food "1" *-- "0..1" FridgeItem

note bottom of RecipeControl
  Sửa nội dung / xóa: người tạo hoặc trưởng nhóm
  (canEdit). Chỉ đổi favorite: mọi thành viên.
end note
@enduml
```

### 7.8. Phân hệ Thống kê & Thông báo (UC47–UC50)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Thống kê & Thông báo
title Phân hệ Thống kê & Thông báo (UC47–UC50)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class StatsUI <<boundary>> {
    -from: Date
    -to: Date
    +showStatistics()
  }
  class NotificationUI <<boundary>> {
    -unreadCount: Integer
    +showNotifications()
    +openNotification()
    +markAllRead()
  }
  class ExpoPushGateway <<boundary>> {
    +sendPush(tokens: List<String>, title: String, body: String, data: Map)
  }
  class RealtimeChannel <<boundary>> {
    +emitToUsers(users: List<User>, event: String, payload: Map)
  }
}

package "Control" {
  class StatisticsControl <<control>> {
    +getStatistics(user: User, from: Date, to: Date)
    -summarizeByType(group: Group, from: Date, to: Date)
    -topFoods(group: Group, from: Date, to: Date)
    -dailySeries(group: Group, from: Date, to: Date)
    -taskCompletion(group: Group, from: Date, to: Date)
  }
  class NotificationControl <<control>> {
    +notifyUsers(users: List<User>, title: String, body: String, data: Map)
    +listNotifications(user: User): List<Notification>
    +markRead(user: User, notifications: List<Notification>)
    +markAllRead(user: User)
  }
}

package "Entity" {
  class Activity <<entity>> {
    -type: ActivityType
    -foodName: String
    -quantity: Real
    -date: Date
  }
  class FridgeItem <<entity>> {
    -expiredDate: Date
    +isExpiringWithin(days: Integer): Boolean
  }
  class ShoppingList <<entity>> {
    -date: Date
  }
  class ShoppingTask <<entity>> {
    -done: Boolean
  }
  class Notification <<entity>> {
    -title: String
    -body: String
    -data: Map
    -readAt: Date [0..1]
    -createdAt: Date
    +markRead()
    +isRead(): Boolean
  }
  class User <<entity>> {
    -pushToken: String
  }
  class Group <<entity>>
}

StatsUI ..> StatisticsControl
NotificationUI ..> NotificationControl
RealtimeChannel ..> NotificationUI : notification,\nnotifications:changed

StatisticsControl ..> Activity
StatisticsControl ..> FridgeItem
StatisticsControl ..> ShoppingList
StatisticsControl ..> ShoppingTask

NotificationControl ..> Notification
NotificationControl ..> User
NotificationControl ..> RealtimeChannel
NotificationControl ..> ExpoPushGateway

Group "1" *-- "0..*" Activity
Group "1" *-- "0..*" ShoppingList
ShoppingList "1" *-- "0..*" ShoppingTask
Activity "0..*" --> "0..1" ShoppingTask : món đã mua
Notification "0..*" --> "1" User : người nhận

note bottom of NotificationControl
  notifyUsers được include bởi: UC26, UC28, UC29,
  UC30, UC31, UC36, UC37.
  Thông báo tự xóa sau 30 ngày, hoặc bị xóa
  ngay khi người nhận bị xóa tài khoản.
end note

note bottom of StatisticsControl
  Khoảng ngày tính theo giờ Việt Nam,
  mặc định 30 ngày gần nhất.
end note
@enduml
```

### 7.9. Phân hệ Quản trị hệ thống (UC51–UC58)

```plantuml
@startuml
' Sơ đồ lớp phân tích - Quản trị hệ thống
title Phân hệ Quản trị hệ thống (UC51–UC58)
skinparam classAttributeIconSize 0
skinparam shadowing false
skinparam class {
  BackgroundColor<<boundary>> #DCEBFF
  BorderColor<<boundary>> #2F6DB5
  BackgroundColor<<control>> #FFF1CC
  BorderColor<<control>> #B7860B
  BackgroundColor<<entity>> #DFF5E1
  BorderColor<<entity>> #2E7D32
}
hide empty members

package "Boundary" {
  class AdminUI <<boundary>> {
    -activeTab: String
    -keyword: String
    +showOverview()
    +manageCategories()
    +manageUnits()
    +searchUsers()
    +toggleLock()
    +toggleAdminRole()
    +deleteUser()
    +showLogs()
  }
}

package "Control" {
  class SystemMonitorControl <<control>> {
    +getOverview()
    +getLogs(limit: Integer): List<SystemLog>
  }
  class CatalogControl <<control>> {
    +getCategories(): List<Category>
    +createCategory(name: String)
    +renameCategory(oldName: String, newName: String)
    +deleteCategory(name: String)
    +getUnits(): List<Unit>
    +createUnit(name: String)
    +renameUnit(oldName: String, newName: String)
    +deleteUnit(name: String)
  }
  class AccountAdminControl <<control>> {
    +searchUsers(keyword: String): List<User>
    +setActivated(admin: User, user: User, activated: Boolean)
    +setRole(admin: User, user: User, role: Role)
    +deleteUser(admin: User, user: User)
    -isLastActiveAdmin(user: User): Boolean
  }
  class GroupControl <<control>> {
    +removeUserFromGroup(user: User)
  }
}

package "Entity" {
  class Category <<entity>> {
    -name: String
  }
  class Unit <<entity>> {
    -name: String
  }
  class User <<entity>> {
    -email: String
    -name: String
    -username: String
    -role: Role
    -isActivated: Boolean
    +isAdmin(): Boolean
    +isActiveAdmin(): Boolean
  }
  enum Role {
    USER
    ADMIN
  }
  class Group <<entity>>
  class Food <<entity>>
  class Notification <<entity>>
  class SystemLog <<entity>> {
    -method: String
    -path: String
    -statusCode: Integer
    -resultCode: String
    -ip: String
    -createdAt: Date
  }
}

AdminUI ..> SystemMonitorControl
AdminUI ..> CatalogControl
AdminUI ..> AccountAdminControl

SystemMonitorControl ..> SystemLog
SystemMonitorControl ..> User : đếm
SystemMonitorControl ..> Group : đếm
SystemMonitorControl ..> Food : đếm
CatalogControl ..> Category
CatalogControl ..> Unit
CatalogControl ..> Food : kiểm tra đang dùng khi xóa
AccountAdminControl ..> User
AccountAdminControl ..> Notification : xóa khi xóa tài khoản
AccountAdminControl ..> GroupControl : gỡ khỏi nhóm khi xóa
GroupControl ..> Group

User ..> Role
SystemLog "0..*" --> "0..1" User : người gọi
Food "0..*" --> "1" Category
Food "0..*" --> "1" Unit
Group "0..1" o-- "1..*" User : thành viên
Notification "0..*" --> "1" User : người nhận

note right of AccountAdminControl
  - searchUsers: thoát ký tự regex trong từ khóa
  - Kiểm tra userId hợp lệ
  - Không khóa / hạ quyền / xóa chính mình (00925)
  - Không khóa / hạ quyền / xóa admin đang
    hoạt động cuối cùng (00926)
end note

note right of CatalogControl
  Không xóa danh mục / đơn vị
  còn Food tham chiếu (00923 / 00924).
end note
@enduml
```

---

## 8. Giải thích các mối quan hệ

### 8.1. Association

| Quan hệ | Multiplicity | Căn cứ |
|---|---|---|
| `Group` → `User` (trưởng nhóm) | Group 0..1 — User 1 | `Group.admin` (required); một người là trưởng nhóm của tối đa một nhóm vì mỗi user chỉ thuộc một nhóm |
| `Group` — `FridgeItem` | 1 — 0..* | `FridgeItem.group` required; phạm vi dữ liệu theo nhóm (vòng đời theo `Food`, xem 8.4). Quan hệ `Group` với `Food`, `ShoppingList`, `MealPlan`, `Recipe`, `Activity` là composition (8.4) |
| `Food` → `Category`, `Food` → `Unit` | 0..* — 1 | `Food.category`, `Food.unit` required |
| `Food` → `User` (người tạo) | 0..* — 0..1 | `Food.createdBy` không required |
| `ShoppingTask` → `Food` | 0..* — 1 | `Task.food` required |
| `ShoppingList` → `User` (người tạo / người được giao) | 0..* — 1 | `belongsTo`, `assignedTo` required |
| `ShoppingTask` → `User` (người đánh dấu) | 0..* — 0..1 | `Task.doneBy` default null |
| `MealPlan` → `Food`, `Recipe` → `Food` | 0..* — 1 | `food` required |
| `Activity` → `Food`, `Activity` → `User` | 0..* — 0..1 | Không required; `foodName` được lưu lại để thống kê không phụ thuộc thực phẩm còn tồn tại |
| `Activity` → `ShoppingTask` (món đã mua) | 0..* — 0..1 | `Activity.task` không required, chỉ gán cho bản ghi `PURCHASE`; dùng để bỏ tick thì xóa đúng bản ghi. Xóa món không xóa `Activity` nên tham chiếu có thể trỏ tới món không còn tồn tại |
| `Recipe` → `User` (người tạo) | 0..* — 0..1 | `Recipe.createdBy` không required; dùng để kiểm tra quyền sửa/xóa |
| `Notification` → `User` (người nhận) | 0..* — 1 | `Notification.user` required |
| `SystemLog` → `User` | 0..* — 0..1 | `Log.user` default null (request chưa đăng nhập) |

### 8.2. Dependency

- **Boundary → Control** (`..>`): mỗi màn hình gọi Control qua API. Ví dụ: `FoodUI ..> FoodControl`, `AdminUI ..> CatalogControl`.
- **Boundary → Boundary** `<<navigate>>`: điều hướng ứng với quan hệ extend trong Use Case:
  - `ShoppingUI ..> FridgeUI`: UC22 extend UC34.
  - `LoginUI ..> VerifyEmailUI`: UC02 extend UC04.
  - `SuggestUI ..> ChatUI`.
- **Control → Entity:** Control tạo, đọc, cập nhật Entity. Ví dụ: `FridgeControl ..> Activity` (ghi lịch sử dùng/bỏ).
- **Control → Control:**
  - `ShoppingControl`, `MealPlanControl`, `ExpiryReminderControl` `..> NotificationControl`: hiện thực quan hệ `<<include>>` tới UC50.
  - `ProfileControl`, `AccountAdminControl` `..> GroupControl`: xử lý nhóm khi xóa tài khoản (`services/groupService.removeUserFromGroup`).
- **Control → Entity có điều kiện:** `GroupControl ..> Food/FridgeItem/ShoppingList/ShoppingTask/MealPlan/Recipe/Activity` (xóa khi nhóm trống), `CatalogControl ..> Food` (kiểm tra đang dùng trước khi xóa danh mục/đơn vị), `RecipeControl ..> Group` (kiểm tra trưởng nhóm).
- **Control → Boundary hệ thống ngoài:** `AuthControl ..> EmailGateway`, `NotificationControl ..> ExpoPushGateway`, `ChatAssistantControl ..> ClaudeGateway`, các Control `..> RealtimeChannel`.
- **Entity → enumeration:** `User ..> Role`, `MealPlan ..> MealType`… thể hiện kiểu của thuộc tính.

### 8.3. Aggregation

| Quan hệ | Multiplicity | Căn cứ vòng đời độc lập |
|---|---|---|
| `Group` ◇— `User` (thành viên) | Group 0..1 — User 1..* | Rời nhóm hoặc bị xóa khỏi nhóm chỉ đặt `user.group = null`, User vẫn tồn tại (`removeUserFromGroup`, `deleteMember`). Nhóm luôn có ít nhất trưởng nhóm, nhóm trống bị xóa |
| `ChatUI` ◇— `ChatMessage` | 1 — 0..40 | Lịch sử hội thoại do màn hình chat giữ và lưu trên thiết bị, giới hạn 40 tin; xóa lịch sử không ảnh hưởng dữ liệu nào khác |

### 8.4. Composition

| Quan hệ | Multiplicity | Căn cứ |
|---|---|---|
| `ShoppingList` ◆— `ShoppingTask` | 1 — 0..* | `Task.list` required; `deleteList` gọi `Task.deleteMany({ list })` trước khi xóa danh sách |
| `Food` ◆— `FridgeItem` | 1 — 0..1 | `FridgeItem.food` required; chỉ mục duy nhất `(food, group)` nên mỗi thực phẩm có tối đa một mục trong tủ; `deleteFood` gọi `FridgeItem.deleteMany({ food })` |
| `Group` ◆— `Food`, `ShoppingList`, `MealPlan`, `Recipe`, `Activity` | 1 — 0..* | Trường `group` required trong từng schema; khi nhóm trống bị xóa, `groupService.deleteGroupData` xóa toàn bộ các dữ liệu này (và kéo theo `FridgeItem`, `ShoppingTask`) trước khi xóa `Group` |

> `MealPlan`, `Recipe`, `ShoppingTask` cũng bị xóa khi xóa `Food` (`foodController.deleteFood`), nhưng được mô hình hóa là **association** với `Food` vì về nghiệp vụ chúng không phải "bộ phận" của thực phẩm, và một bộ phận chỉ có một tổng thể (`MealPlan`, `Recipe` thuộc `Group`; `ShoppingTask` thuộc `ShoppingList`). Việc xóa theo do `FoodControl` đảm nhận (thể hiện bằng dependency "xóa theo" trong sơ đồ 7.3).
>
> `FridgeItem` có trường `group` nhưng được mô hình là bộ phận của `Food` (không phải của `Group`) để giữ một tổng thể duy nhất; vì `Food` là bộ phận của `Group` nên xóa nhóm vẫn xóa `FridgeItem`.
>
> `Activity` thuộc `Group` nhưng **không** bị xóa theo `Food` hay `ShoppingTask`: lịch sử mua/dùng/bỏ được giữ cho thống kê đến khi chính nhóm bị xóa.

### 8.5. Generalization

Không có quan hệ kế thừa giữa các lớp phân tích:
- Code không có lớp cha–con.
- Vai trò trưởng nhóm / quản trị viên được thể hiện bằng association (`Group` → `User` trưởng nhóm) và thuộc tính `User.role`, không phải lớp con.
- Quan hệ kế thừa Actor (Trưởng nhóm, Quản trị viên → Người dùng) thuộc mô hình Use Case, không chuyển thành kế thừa lớp.

### 8.6. Multiplicity

Multiplicity lấy từ ba căn cứ:
- `required: true` → 1. Không required hoặc `default: null` → 0..1.
- Mảng tham chiếu → 0..* hoặc 1..*.
- Chỉ mục duy nhất `(food, group)` → 0..1 cho `FridgeItem` của một `Food`.

Riêng `Group 0..1 — 1..* User` thể hiện hai ràng buộc nghiệp vụ:
- Mỗi người dùng thuộc tối đa một nhóm (`User.group` đơn, `createGroup`/`addMember` từ chối khi đã có nhóm).
- Nhóm luôn có ít nhất một thành viên.

---

## 9. Đối chiếu với Source Code

| Nhóm lớp | File làm căn cứ | Thành phần triển khai tương ứng | Khác biệt giữa mô hình và code |
|---|---|---|---|
| Boundary – giao diện | `mobile/src/screens/**` | 25 màn hình React Native, gọi API qua `mobile/src/api/index.js` | Gộp nhiều màn hình cùng nhóm Use Case thành một Boundary (ví dụ: 3 màn hình mua sắm → `ShoppingUI`). Lớp REST `routes/index.js` không mô hình riêng: nó là kênh vận chuyển giữa Boundary và Control |
| Boundary – hệ thống ngoài | `utils/mailer.js`, `utils/push.js`, `services/chatbot.js`, `realtime.js`, `jobs/expiryReminder.js` | Hàm module | `chatbot.js` được tách làm hai: phần gọi SDK → `ClaudeGateway`, phần dựng ngữ cảnh → `ChatAssistantControl`. `expiryReminder.js` tách thành `ReminderScheduler` (`start`) và `ExpiryReminderControl` (`runOnce`) |
| Control | `controllers/*.js`, `utils/notify.js`, `services/chatbot.js`, `services/groupService.js`, `utils/groupHelper.js`, `utils/date.js` | 11 module controller dạng hàm `exports.xxx`, 2 module service | `adminController` tách thành 3 Control (Catalog, AccountAdmin, SystemMonitor). `recipeController.suggest` → `SuggestionControl`. `utils/notify.js` + `notificationController` → `NotificationControl`. `services/groupService.js` (`removeUserFromGroup`, `deleteGroupData`) dùng chung cho `leaveGroup`, `deleteUser`, `deleteUserById` → gộp vào `GroupControl`, khớp với mô hình. Kiểm tra trưởng nhóm vẫn **lặp** ở nhiều nơi: `groupHelper.isGroupAdmin/isLeader/isOwnerOrLeader`, `shoppingController.isAdminOf`, `mealController.isGroupAdmin`, `foodController.canEdit`, so sánh trực tiếp trong `groupController`; mô hình gom về `Group.isLeader`. `utils/date.js` (đầu/cuối ngày theo giờ VN) là chi tiết của `MealPlanControl`, `StatisticsControl` |
| Entity | `models/*.js` | 13 schema Mongoose | Code dùng **mô hình dữ liệu thiếu hành vi**: chỉ `User.toPublic` và `Notification.toClient` là method. Các phương thức nghiệp vụ trong mô hình nằm rải rác trong controller/utils: `checkPassword` (bcrypt.compare), `issueVerificationCode` (`issueCode`), `verifyCode` (đếm `verificationAttempts`), `isActiveAdmin` (`adminController`), `computeExpiredDate`, `isLeader`, `Recipe.isCreatedBy` (`groupHelper.isOwnerOrLeader`), `markDone`, `toggleFavorite`. Đổi tên cho rõ nghĩa: `Task` → `ShoppingTask`, `Log` → `SystemLog`, `MealPlan.name/timestamp` → `meal/date`, `password` → `passwordHash`. `ChatMessage` không có schema: chỉ là cấu trúc `{role, content}` trong request và AsyncStorage |
| Phân quyền | `middleware/auth.js` | `auth`, `optionalAuth`, `adminOnly` | Kiểm tra `isActivated` và `role` được thể hiện qua `User.isActivated`, `User.isAdmin()`; middleware là hạ tầng nên không có lớp riêng |
| Lược bỏ | `middleware/rateLimit.js`, `errorHandler.js`, `upload.js`, `utils/response.js`, `utils/messages.js`, `utils/validators.js`, `seed.js`, `userController.refreshToken`, `savePushToken` | — | Thuần kỹ thuật; ràng buộc kiểm tra dữ liệu được ghi trong trách nhiệm của Control |

---

## 10. Nhận xét và kết luận

### 10.1. Mức độ bao phủ Use Case

- **58/58 Use Case** được ánh xạ tới đủ Boundary, Control, Entity (mục 5).
- **51 lớp phân tích:**
  - 21 Boundary: 16 giao diện người dùng, 5 giao tiếp hệ thống/thời gian.
  - 16 Control.
  - 14 Entity.
  - Thêm 5 kiểu liệt kê.
- Mọi quan hệ include của Use Case (UC01 → UC03; UC26, UC28–UC31, UC36, UC37 → UC50) đều có dependency Control → Control/Boundary tương ứng.
- Các quan hệ extend có điều hướng giữa Boundary tương ứng.

### 10.2. Những lớp quan trọng

- **`Group` và `User`:** mọi dữ liệu nghiệp vụ được phân vùng theo nhóm và có vòng đời theo nhóm (composition). Quyền trưởng nhóm (`Group.isLeader`) quyết định ai được ghi vào danh sách mua sắm, kế hoạch bữa ăn, thành viên, và ai ngoài người tạo được sửa/xóa thực phẩm, công thức.
- **`Food`:** trung tâm của mô hình dữ liệu. `FridgeItem`, `ShoppingTask`, `MealPlan`, `Recipe`, `Activity` đều tham chiếu tới nó.
- **`FridgeItem`:** đầu vào cho nhắc hạn (UC26), gợi ý món (UC45), trợ lý AI (UC46) và thống kê (UC47).
- **`NotificationControl`:** điểm hội tụ của 7 Use Case include UC50, nối với hai kênh ngoài (Socket.IO, Expo Push).
- **`Activity`:** nguồn duy nhất của thống kê; được ghi bởi `FridgeControl` và `ShoppingControl`.

### 10.3. Các vấn đề phát hiện

1. **`Activity.categoryName` không bao giờ được gán.** Schema có trường này nhưng không chỗ nào ghi nên đã lược khỏi mô hình. Thống kê theo danh mục hiện không làm được.
2. **Xóa thành viên khỏi nhóm không chuyển danh sách mua sắm.** `groupController.deleteMember` (UC14) chỉ gỡ người đó khỏi `members`, không gọi `removeUserFromGroup`. Các `ShoppingList` mà người đó tạo hoặc được giao vẫn trỏ tới một người không còn trong nhóm: không ai ngoài trưởng nhóm đánh dấu được và người cũ vẫn nhận thông báo khi danh sách được sửa.
3. **Mỗi thực phẩm chỉ có một mục trong tủ** (chỉ mục duy nhất `food + group`). Không lưu được hai lô cùng loại có hạn dùng khác nhau.
4. **Kiểu số lượng không thống nhất:**
   - `ShoppingTask.quantity` là String.
   - `FridgeItem.quantity` và `Activity.quantity` là số.
   - Khi đánh dấu đã mua, code dùng `parseFloat` nên "nửa kg" bị ghi thành 1.
5. **Logic trùng lặp** trong code: kiểm tra trưởng nhóm vẫn nằm ở nhiều nơi (`groupHelper`, `shoppingController.isAdminOf`, `mealController.isGroupAdmin`, `foodController.canEdit`, `groupController`). Mô hình gom về `Group.isLeader`; có thể refactor các controller dùng chung `groupHelper.isLeader` / `isOwnerOrLeader`.
6. **Tham chiếu treo trong `Activity`:** `Activity.food` và `Activity.task` vẫn giữ ID sau khi thực phẩm/món bị xóa (chủ ý để giữ thống kê). Thống kê dùng `foodName` nên không bị ảnh hưởng, nhưng mọi truy vấn `populate` theo hai trường này cần chấp nhận giá trị `null`.

**Các vấn đề của phiên bản trước đã được sửa trong code** (commit 1.3–1.7):

| Vấn đề cũ | Cách code hiện tại xử lý |
|---|---|
| Ghi trùng lịch sử mua khi tick/bỏ tick | `markTask` chỉ đổi khi trạng thái thay đổi (cập nhật có điều kiện), bỏ tick thì xóa `Activity(PURCHASE)` theo `task` |
| Xóa nhóm trống để lại dữ liệu mồ côi | `groupService.deleteGroupData` xóa toàn bộ dữ liệu nhóm trước khi xóa `Group` |
| Xóa danh mục/đơn vị vi phạm `Food → Category/Unit [1]` | `deleteCategory`/`deleteUnit` trả `00923`/`00924` khi còn `Food` dùng |
| Xóa tài khoản để lại `Notification` và `ShoppingList.assignedTo/belongsTo` trỏ tới người đã xóa | Xóa `Notification` của người đó; `removeUserFromGroup` chuyển danh sách cho trưởng nhóm (trừ trường hợp UC14, xem mục 2 ở trên) |
| Quyền với `Recipe` lỏng hơn `Food` | Sửa nội dung/xóa công thức chỉ cho người tạo hoặc trưởng nhóm (`isOwnerOrLeader`) |
| Gỡ người dùng khỏi nhóm bị lặp ở 2 nơi | Gom về `services/groupService.removeUserFromGroup` |

### 10.4. Những điểm chưa đủ thông tin để kết luận

- **`ChatMessage` là Entity hay chỉ là dữ liệu tạm:** hiện chỉ lưu trên thiết bị. Nếu nghiệp vụ cần lưu hội thoại phía server, cần schema và quan hệ `User 1 — 0..* ChatMessage`.
- **Phạm vi `Category`/`Unit`:** đang dùng chung toàn hệ thống (`unique` toàn cục, không có `group`). Chưa rõ có cần danh mục riêng theo nhóm không.
- **`FridgeItem.createdBy`, `MealPlan.createdBy`** được lưu nhưng không dùng trong kiểm tra quyền hay hiển thị. Chưa rõ mục đích nghiệp vụ dự kiến. (`Food.createdBy` và `Recipe.createdBy` đã được dùng để kiểm tra quyền sửa/xóa.)
- **Xóa nhóm trống xóa cả lịch sử thống kê (`Activity`):** đây là hành vi hiện tại của `deleteGroupData`; chưa rõ nghiệp vụ có cần lưu trữ lịch sử lâu dài sau khi nhóm giải tán không.
- **Hai API `GET /fridge/expiring` và `GET /fridge/:foodName`** không được giao diện gọi. `FridgeControl.getExpiring` được giữ trong mô hình vì phục vụ UC25 về mặt nghiệp vụ.
