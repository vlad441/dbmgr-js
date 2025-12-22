class LWWRegister {
  constructor() {
    this.value = null;
    this.timestamp = 0;
  }

  write(value, timestamp) {
    if (timestamp > this.timestamp) {
      this.value = value;
      this.timestamp = timestamp;
    }
  }

  merge(other) {
    if (other.timestamp > this.timestamp) {
      this.value = other.value;
      this.timestamp = other.timestamp;
    }
  }

  read() {
    return this.value;
  }

  toJSON() {
    return {
      value: this.value,
      timestamp: this.timestamp
    };
  }

  static fromJSON(json) {
    const register = new LWWRegister();
    register.value = json.value;
    register.timestamp = json.timestamp;
    return register;
  }
}

// Пример использования LWW-Register
const registerA = new LWWRegister();
const registerB = new LWWRegister();

const timestampA = Date.now();
registerA.write('foo', timestampA);

const timestampB = timestampA + 1; // Предположим, что узел B обновляет позже
registerB.write('bar', timestampB);

// Синхронизация и слияние регистров
registerA.merge(registerB);
registerB.merge(registerA);

console.log('Register A value:', registerA.read()); // Output: bar
console.log('Register B value:', registerB.read()); // Output: bar

// Сохранение и загрузка состояния
const jsonA = registerA.toJSON();
const jsonB = registerB.toJSON();

const loadedRegisterA = LWWRegister.fromJSON(jsonA);
const loadedRegisterB = LWWRegister.fromJSON(jsonB);

console.log('Loaded Register A value:', loadedRegisterA.read()); // Output: bar
console.log('Loaded Register B value:', loadedRegisterB.read()); // Output: bar