# Design Document: 2FA Authenticator

## Overview

本设计文档描述了一个基于Web的2FA验证器应用的技术架构和实现方案。该应用使用纯前端技术实现TOTP（基于时间的一次性密码）生成功能，所有数据存储在浏览器本地，无需后端服务器。

核心技术栈：
- HTML5 + CSS3 + JavaScript (ES6+)
- TOTP算法实现 (RFC 6238)
- Web Crypto API / 第三方库用于HMAC-SHA1计算
- LocalStorage用于数据持久化

## Architecture

```mermaid
graph TB
    subgraph "Frontend Application"
        UI[UI Layer]
        KM[Key Manager]
        TG[TOTP Generator]
        CT[Countdown Timer]
        LS[LocalStorage Service]
    end
    
    UI --> KM
    UI --> CT
    KM --> TG
    KM --> LS
    TG --> CT
    
    subgraph "Browser APIs"
        LocalStorage[(LocalStorage)]
        Clipboard[Clipboard API]
    end
    
    LS --> LocalStorage
    UI --> Clipboard
```

### 数据流

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant KeyManager
    participant TOTPGenerator
    participant LocalStorage
    
    User->>UI: 输入密钥
    UI->>KeyManager: addKey(secret, name)
    KeyManager->>LocalStorage: saveKey()
    KeyManager->>TOTPGenerator: generateCode(secret)
    TOTPGenerator-->>UI: 返回6位验证码
    UI-->>User: 显示验证码和倒计时
```

## Components and Interfaces

### 1. TOTPGenerator

负责根据密钥生成TOTP验证码。

```typescript
interface TOTPGenerator {
  /**
   * 生成TOTP验证码
   * @param secret Base32编码的密钥
   * @param timestamp 可选的时间戳（默认当前时间）
   * @returns 6位数字验证码字符串
   */
  generateCode(secret: string, timestamp?: number): string;
  
  /**
   * 获取当前时间步的剩余秒数
   * @returns 0-30之间的整数
   */
  getRemainingSeconds(): number;
  
  /**
   * 验证密钥格式是否有效
   * @param secret 待验证的密钥
   * @returns 是否为有效的Base32编码
   */
  isValidSecret(secret: string): boolean;
}
```

**实现细节：**
- 使用30秒时间步长
- 使用SHA-1哈希算法
- 生成6位数字验证码
- Base32解码密钥后进行HMAC-SHA1计算

### 2. KeyManager

管理密钥的CRUD操作。

```typescript
interface KeyEntry {
  id: string;           // 唯一标识符
  secret: string;       // Base32编码的密钥
  name: string;         // 账户名称
  createdAt: number;    // 创建时间戳
}

interface KeyManager {
  /**
   * 添加新密钥
   * @param secret Base32编码的密钥
   * @param name 可选的账户名称
   * @returns 新创建的KeyEntry或错误
   */
  addKey(secret: string, name?: string): KeyEntry | Error;
  
  /**
   * 删除密钥
   * @param id 密钥ID
   * @returns 是否删除成功
   */
  deleteKey(id: string): boolean;
  
  /**
   * 获取所有密钥
   * @returns 密钥列表
   */
  getAllKeys(): KeyEntry[];
  
  /**
   * 从LocalStorage加载密钥
   */
  loadKeys(): void;
  
  /**
   * 保存密钥到LocalStorage
   */
  saveKeys(): void;
}
```

### 3. CountdownTimer

管理验证码刷新倒计时。

```typescript
interface CountdownTimer {
  /**
   * 启动倒计时
   * @param onTick 每秒回调，参数为剩余秒数
   * @param onExpire 倒计时结束回调
   */
  start(onTick: (seconds: number) => void, onExpire: () => void): void;
  
  /**
   * 停止倒计时
   */
  stop(): void;
  
  /**
   * 获取当前剩余秒数
   */
  getRemainingSeconds(): number;
}
```

### 4. LocalStorageService

封装LocalStorage操作。

```typescript
interface LocalStorageService {
  /**
   * 保存数据
   * @param key 存储键名
   * @param data 要存储的数据
   */
  save<T>(key: string, data: T): void;
  
  /**
   * 读取数据
   * @param key 存储键名
   * @returns 存储的数据或null
   */
  load<T>(key: string): T | null;
  
  /**
   * 删除数据
   * @param key 存储键名
   */
  remove(key: string): void;
}
```

### 5. UI Components

```typescript
// 主应用状态
interface AppState {
  keys: KeyEntry[];
  isAddModalOpen: boolean;
  currentCodes: Map<string, string>;  // keyId -> code
  remainingSeconds: number;
}

// UI事件处理
interface UIHandlers {
  onAddKey: (secret: string, name: string) => void;
  onDeleteKey: (id: string) => void;
  onCopyCode: (code: string) => void;
  onOpenAddModal: () => void;
  onCloseAddModal: () => void;
}
```

## Data Models

### KeyEntry Schema

```typescript
interface KeyEntry {
  id: string;           // UUID v4格式
  secret: string;       // Base32编码，长度16-64字符
  name: string;         // 账户名称，最大50字符
  createdAt: number;    // Unix时间戳（毫秒）
}
```

### LocalStorage Schema

存储键名：`2fa_keys`

```json
{
  "keys": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "secret": "JBSWY3DPEHPK3PXP",
      "name": "Google Account",
      "createdAt": 1704067200000
    }
  ],
  "version": 1
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Key Persistence Round-Trip

*For any* valid KeyEntry (with valid Base32 secret and optional name), saving it to LocalStorage and then loading it back SHALL produce an equivalent KeyEntry with the same id, secret, name, and createdAt values.

**Validates: Requirements 1.2, 1.4, 4.4, 7.1, 7.2**

### Property 2: TOTP Generates 6-Digit Codes

*For any* valid Base32-encoded secret key and any timestamp, the TOTP_Generator SHALL produce a string that:
- Contains exactly 6 characters
- All characters are digits (0-9)

**Validates: Requirements 2.1**

### Property 3: TOTP Same Code Within Time Window

*For any* valid secret key and any two timestamps T1 and T2 where `floor(T1/30) == floor(T2/30)`, the TOTP_Generator SHALL produce identical verification codes.

**Validates: Requirements 2.3**

### Property 4: TOTP Different Codes Across Time Windows

*For any* valid secret key and any two timestamps T1 and T2 where `floor(T1/30) != floor(T2/30)`, the TOTP_Generator SHALL produce different verification codes with high probability (>99.99% for random secrets).

**Validates: Requirements 2.4**

### Property 5: Countdown Timer Range Invariant

*For any* point in time, the Countdown_Timer's remaining seconds value SHALL be an integer in the range [0, 30].

**Validates: Requirements 3.1**

### Property 6: Delete Removes Key From Storage

*For any* KeyEntry that exists in storage, after calling deleteKey(id), the key SHALL no longer be retrievable via getAllKeys() or from LocalStorage.

**Validates: Requirements 5.1**

### Property 7: Invalid Key Rejection

*For any* string that is not a valid Base32-encoded secret (including empty strings, strings with invalid characters, or strings with incorrect padding), the Key_Manager SHALL reject the input and not add it to storage.

**Validates: Requirements 1.3**

### Property 8: Corrupted Data Graceful Handling

*For any* corrupted or malformed JSON data in LocalStorage, the Key_Manager SHALL not throw an exception and SHALL return an empty key list or recover gracefully.

**Validates: Requirements 7.3**

## Error Handling

### Input Validation Errors

| Error Condition | Handling Strategy |
|----------------|-------------------|
| Empty secret key | Display "请输入密钥" error message |
| Invalid Base32 characters | Display "密钥格式无效，请检查是否为Base32编码" |
| Secret key too short | Display "密钥长度不足" |

### Storage Errors

| Error Condition | Handling Strategy |
|----------------|-------------------|
| LocalStorage unavailable | Display warning, operate in memory-only mode |
| Corrupted stored data | Clear corrupted data, start fresh with empty list |
| Storage quota exceeded | Display "存储空间已满" error |

### Clipboard Errors

| Error Condition | Handling Strategy |
|----------------|-------------------|
| Clipboard API unavailable | Fall back to select-and-copy prompt |
| Permission denied | Display "请允许剪贴板访问权限" |

## Testing Strategy

### Unit Tests

单元测试用于验证特定示例和边界情况：

1. **TOTP Generator Tests**
   - Test with RFC 6238 test vectors
   - Test boundary conditions (time step transitions)
   - Test invalid secret handling

2. **Base32 Decoder Tests**
   - Test valid Base32 strings
   - Test invalid characters
   - Test padding variations

3. **KeyManager Tests**
   - Test add/delete operations
   - Test empty state handling
   - Test duplicate key handling

4. **LocalStorage Service Tests**
   - Test save/load operations
   - Test data migration
   - Test error recovery

### Property-Based Tests

属性测试用于验证跨所有输入的通用属性。使用 **fast-check** 库进行属性测试。

每个属性测试配置：
- 最少100次迭代
- 使用随机种子确保可重现性

**测试标注格式**: `Feature: 2fa-authenticator, Property {number}: {property_text}`

| Property | Test Description |
|----------|------------------|
| Property 1 | Generate random KeyEntry, save to storage, load back, verify equality |
| Property 2 | Generate random valid secrets and timestamps, verify 6-digit output |
| Property 3 | Generate random secrets and timestamp pairs within same window, verify same code |
| Property 4 | Generate random secrets and timestamp pairs in different windows, verify different codes |
| Property 5 | Generate random timestamps, verify remaining seconds in [0, 30] |
| Property 6 | Generate random keys, add then delete, verify removal |
| Property 7 | Generate random invalid strings, verify rejection |
| Property 8 | Generate random corrupted JSON, verify graceful handling |

### Integration Tests

1. **End-to-End Flow**
   - Add key → Generate code → Copy code → Delete key
   
2. **Persistence Flow**
   - Add keys → Reload page → Verify keys restored

3. **Timer Integration**
   - Verify code refresh at 30-second boundaries
