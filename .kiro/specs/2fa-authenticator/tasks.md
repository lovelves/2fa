# Implementation Plan: 2FA Authenticator

## Overview

使用纯JavaScript实现一个Web端2FA验证器应用。采用模块化设计，分步实现TOTP生成、密钥管理、UI交互等功能。使用fast-check进行属性测试。

## Tasks

- [x] 1. 项目初始化和基础结构
  - 创建项目目录结构
  - 创建index.html基础页面
  - 创建CSS样式文件（深色主题）
  - 设置测试环境（Jest + fast-check）
  - _Requirements: 8.1, 8.2_

- [x] 2. 实现Base32解码器
  - [x] 2.1 实现base32Decode函数
    - 支持标准Base32字符集（A-Z, 2-7）
    - 处理大小写不敏感
    - 处理填充字符
    - _Requirements: 1.2, 1.3_
  - [x] 2.2 编写Base32解码器属性测试
    - **Property 7: Invalid Key Rejection**
    - **Validates: Requirements 1.3**

- [x] 3. 实现TOTP生成器核心
  - [x] 3.1 实现HMAC-SHA1计算
    - 使用Web Crypto API或纯JS实现
    - _Requirements: 2.2_
  - [x] 3.2 实现TOTP算法
    - 实现generateCode(secret, timestamp)函数
    - 使用30秒时间步长
    - 生成6位数字验证码
    - _Requirements: 2.1, 2.3, 2.4_
  - [x] 3.3 编写TOTP生成器属性测试
    - **Property 2: TOTP Generates 6-Digit Codes**
    - **Property 3: TOTP Same Code Within Time Window**
    - **Property 4: TOTP Different Codes Across Time Windows**
    - **Validates: Requirements 2.1, 2.3, 2.4**

- [x] 4. 实现LocalStorage服务
  - [x] 4.1 实现LocalStorageService模块
    - 实现save(key, data)方法
    - 实现load(key)方法
    - 实现remove(key)方法
    - 处理JSON序列化/反序列化
    - _Requirements: 7.1, 7.2_
  - [x] 4.2 编写LocalStorage属性测试
    - **Property 8: Corrupted Data Graceful Handling**
    - **Validates: Requirements 7.3**

- [x] 5. 实现密钥管理器
  - [x] 5.1 实现KeyManager模块
    - 实现addKey(secret, name)方法
    - 实现deleteKey(id)方法
    - 实现getAllKeys()方法
    - 实现loadKeys()和saveKeys()方法
    - 生成UUID作为密钥ID
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 4.4, 5.1_
  - [x] 5.2 编写密钥管理器属性测试
    - **Property 1: Key Persistence Round-Trip**
    - **Property 6: Delete Removes Key From Storage**
    - **Validates: Requirements 1.2, 1.4, 4.4, 5.1**

- [x] 6. Checkpoint - 核心功能验证
  - 确保所有核心模块测试通过
  - 验证TOTP生成与标准测试向量一致
  - 如有问题请询问用户

- [x] 7. 实现倒计时器
  - [x] 7.1 实现CountdownTimer模块
    - 实现start(onTick, onExpire)方法
    - 实现stop()方法
    - 实现getRemainingSeconds()方法
    - 每秒更新剩余时间
    - _Requirements: 3.1, 3.2, 3.3_
  - [x] 7.2 编写倒计时器属性测试
    - **Property 5: Countdown Timer Range Invariant**
    - **Validates: Requirements 3.1**

- [x] 8. 实现用户界面
  - [x] 8.1 创建主页面HTML结构
    - 导航栏和标题
    - 添加密钥按钮
    - 密钥列表容器
    - _Requirements: 4.1, 4.2, 8.4_
  - [x] 8.2 实现添加密钥模态框
    - 密钥输入框
    - 账户名称输入框
    - 提交和取消按钮
    - 表单验证
    - _Requirements: 1.1, 1.3_
  - [x] 8.3 实现密钥列表渲染
    - 显示账户名称
    - 显示验证码（大字体绿色）
    - 显示倒计时圆环
    - 删除按钮
    - _Requirements: 4.3, 8.2, 8.3_
  - [x] 8.4 实现深色主题样式
    - 深色背景
    - 高对比度验证码显示
    - 响应式布局
    - _Requirements: 8.1, 8.2, 8.3_

- [x] 9. 实现交互功能
  - [x] 9.1 实现验证码自动刷新
    - 每30秒自动更新所有验证码
    - 同步倒计时显示
    - _Requirements: 2.4, 3.3_
  - [x] 9.2 实现一键复制功能
    - 点击验证码复制到剪贴板
    - 显示复制成功提示
    - 处理复制失败情况
    - _Requirements: 6.1, 6.2, 6.3_
  - [x] 9.3 实现密钥删除功能
    - 删除确认（可选）
    - 更新UI列表
    - _Requirements: 5.1, 5.3_

- [x] 10. 实现页面加载恢复
  - 页面加载时从LocalStorage恢复密钥
  - 立即生成所有验证码
  - 启动倒计时器
  - _Requirements: 7.2, 4.4_

- [x] 11. Final Checkpoint - 完整功能验证
  - 确保所有测试通过
  - 验证完整用户流程
  - 如有问题请询问用户

## Notes

- 所有任务都是必做项，包括属性测试
- 每个任务都引用了具体的需求条款以确保可追溯性
- 属性测试验证通用正确性属性
- 单元测试验证特定示例和边界情况
- Checkpoint任务用于阶段性验证
