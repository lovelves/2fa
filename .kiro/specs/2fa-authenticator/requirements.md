# Requirements Document

## Introduction

本文档定义了一个基于Web的2FA（双因素认证）验证器应用的需求。该应用允许用户管理TOTP密钥并生成基于时间的一次性验证码，类似于Google Authenticator等应用的功能。

## Glossary

- **TOTP_Generator**: 基于时间的一次性密码生成器，使用TOTP算法（RFC 6238）
- **Secret_Key**: Base32编码的密钥字符串，用于生成验证码
- **Verification_Code**: 由TOTP算法生成的6位数字验证码
- **Key_Manager**: 管理密钥的增删改查操作的组件
- **Local_Storage**: 浏览器本地存储，用于持久化保存密钥数据
- **Countdown_Timer**: 显示验证码剩余有效时间的倒计时器

## Requirements

### Requirement 1: 添加新密钥

**User Story:** As a user, I want to add new secret keys with optional account names, so that I can generate verification codes for my accounts.

#### Acceptance Criteria

1. WHEN a user clicks the "生成验证码" button, THE Key_Manager SHALL display a modal form with secret key and account name input fields
2. WHEN a user submits a valid Base32-encoded secret key, THE Key_Manager SHALL save the key to Local_Storage and display the generated verification code
3. WHEN a user submits an invalid or empty secret key, THE Key_Manager SHALL display an error message and prevent the key from being saved
4. WHERE an account name is provided, THE Key_Manager SHALL associate the name with the secret key for display purposes
5. WHERE no account name is provided, THE Key_Manager SHALL use a default label for the key entry

### Requirement 2: 生成TOTP验证码

**User Story:** As a user, I want to generate time-based verification codes from my saved keys, so that I can authenticate with services that require 2FA.

#### Acceptance Criteria

1. THE TOTP_Generator SHALL generate a 6-digit Verification_Code using the TOTP algorithm (RFC 6238)
2. THE TOTP_Generator SHALL use SHA-1 as the default hash algorithm
3. THE TOTP_Generator SHALL use a 30-second time step for code generation
4. WHEN the current time step expires, THE TOTP_Generator SHALL automatically generate a new Verification_Code
5. THE TOTP_Generator SHALL display the Verification_Code in a clearly readable format

### Requirement 3: 验证码倒计时显示

**User Story:** As a user, I want to see how much time remains before the current code expires, so that I know when to expect a new code.

#### Acceptance Criteria

1. THE Countdown_Timer SHALL display the remaining seconds (0-30) until the next code refresh
2. THE Countdown_Timer SHALL update every second
3. WHEN the countdown reaches zero, THE Countdown_Timer SHALL reset to 30 and trigger a new code generation
4. THE Countdown_Timer SHALL provide visual feedback (e.g., circular progress indicator) showing time remaining

### Requirement 4: 密钥列表管理

**User Story:** As a user, I want to view and manage all my saved keys in a list, so that I can easily access verification codes for multiple accounts.

#### Acceptance Criteria

1. THE Key_Manager SHALL display all saved keys in a scrollable list
2. WHEN no keys are saved, THE Key_Manager SHALL display a helpful message prompting the user to add their first key
3. THE Key_Manager SHALL display each key entry with its account name and current Verification_Code
4. THE Key_Manager SHALL persist all keys to Local_Storage for retrieval on page reload

### Requirement 5: 删除密钥

**User Story:** As a user, I want to delete keys I no longer need, so that I can keep my key list organized.

#### Acceptance Criteria

1. WHEN a user clicks the delete button for a key entry, THE Key_Manager SHALL remove the key from the list and Local_Storage
2. THE Key_Manager SHALL provide a delete button for each key entry in management mode
3. WHEN a key is deleted, THE Key_Manager SHALL immediately update the displayed list

### Requirement 6: 一键复制验证码

**User Story:** As a user, I want to quickly copy verification codes to my clipboard, so that I can easily paste them into login forms.

#### Acceptance Criteria

1. WHEN a user clicks on a Verification_Code, THE System SHALL copy the code to the clipboard
2. WHEN the code is successfully copied, THE System SHALL provide visual feedback (e.g., toast notification or highlight)
3. IF the clipboard operation fails, THEN THE System SHALL display an error message

### Requirement 7: 数据持久化

**User Story:** As a user, I want my saved keys to persist across browser sessions, so that I don't have to re-enter them every time.

#### Acceptance Criteria

1. THE Key_Manager SHALL store all secret keys in Local_Storage using JSON format
2. WHEN the page loads, THE Key_Manager SHALL retrieve and display all previously saved keys
3. THE Key_Manager SHALL handle corrupted or invalid stored data gracefully without crashing

### Requirement 8: 用户界面设计

**User Story:** As a user, I want a clean, modern dark-themed interface, so that the app is pleasant to use and easy on the eyes.

#### Acceptance Criteria

1. THE System SHALL use a dark color scheme as the default theme
2. THE System SHALL display verification codes in a large, easily readable font with high contrast (e.g., green on dark background)
3. THE System SHALL be responsive and work well on both desktop and mobile devices
4. THE System SHALL provide clear visual hierarchy with prominent action buttons
