/* Game Boy (DMG-01) hardware emulator bundle (window.GBEmu = { Emulator, Button }).
 *
 * Upstream: gboy.ts by Max Leiter (https://github.com/MaxLeiter/gboy.ts)
 * License: MIT License — Copyright (c) 2026 Max Leiter
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
(() => {
  // gboy.ts/src/cpu.ts
  class CPU {
    static ILLEGAL_OPCODES = new Set([
      211,
      219,
      221,
      227,
      228,
      235,
      236,
      237,
      244,
      252,
      253
    ]);
    memory;
    _a = 0;
    _f = 0;
    _b = 0;
    _c = 0;
    _d = 0;
    _e = 0;
    _h = 0;
    _l = 0;
    _sp = 0;
    _pc = 0;
    halted = false;
    stopped = false;
    ime = false;
    imeDelay = 0;
    haltBug = false;
    hardLocked = false;
    constructor(memory) {
      this.memory = memory;
      this.reset();
    }
    reset() {
      this.af = 432;
      this.bc = 19;
      this.de = 216;
      this.hl = 333;
      this._sp = 65534;
      this._pc = 256;
      this.ime = false;
      this.imeDelay = 0;
      this.haltBug = false;
      this.hardLocked = false;
      this.halted = false;
      this.stopped = false;
    }
    get a() {
      return this._a;
    }
    set a(v) {
      this._a = v & 255;
    }
    get f() {
      return this._f;
    }
    set f(v) {
      this._f = v & 240;
    }
    get b() {
      return this._b;
    }
    set b(v) {
      this._b = v & 255;
    }
    get c() {
      return this._c;
    }
    set c(v) {
      this._c = v & 255;
    }
    get d() {
      return this._d;
    }
    set d(v) {
      this._d = v & 255;
    }
    get e() {
      return this._e;
    }
    set e(v) {
      this._e = v & 255;
    }
    get h() {
      return this._h;
    }
    set h(v) {
      this._h = v & 255;
    }
    get l() {
      return this._l;
    }
    set l(v) {
      this._l = v & 255;
    }
    get af() {
      return this._a << 8 | this._f;
    }
    set af(v) {
      this._a = v >> 8 & 255;
      this._f = v & 240;
    }
    get bc() {
      return this._b << 8 | this._c;
    }
    set bc(v) {
      this._b = v >> 8 & 255;
      this._c = v & 255;
    }
    get de() {
      return this._d << 8 | this._e;
    }
    set de(v) {
      this._d = v >> 8 & 255;
      this._e = v & 255;
    }
    get hl() {
      return this._h << 8 | this._l;
    }
    set hl(v) {
      this._h = v >> 8 & 255;
      this._l = v & 255;
    }
    get sp() {
      return this._sp;
    }
    set sp(v) {
      this._sp = v & 65535;
    }
    get pc() {
      return this._pc;
    }
    set pc(v) {
      this._pc = v & 65535;
    }
    get flagZ() {
      return (this._f & 128) !== 0;
    }
    set flagZ(v) {
      this._f = v ? this._f | 128 : this._f & ~128;
    }
    get flagN() {
      return (this._f & 64) !== 0;
    }
    set flagN(v) {
      this._f = v ? this._f | 64 : this._f & ~64;
    }
    get flagH() {
      return (this._f & 32) !== 0;
    }
    set flagH(v) {
      this._f = v ? this._f | 32 : this._f & ~32;
    }
    get flagC() {
      return (this._f & 16) !== 0;
    }
    set flagC(v) {
      this._f = v ? this._f | 16 : this._f & ~16;
    }
    getR8(index) {
      switch (index) {
        case 0:
          return this._b;
        case 1:
          return this._c;
        case 2:
          return this._d;
        case 3:
          return this._e;
        case 4:
          return this._h;
        case 5:
          return this._l;
        case 6:
          return this.memory.readByte(this.hl);
        case 7:
          return this._a;
        default:
          return 0;
      }
    }
    setR8(index, value) {
      value &= 255;
      switch (index) {
        case 0:
          this._b = value;
          break;
        case 1:
          this._c = value;
          break;
        case 2:
          this._d = value;
          break;
        case 3:
          this._e = value;
          break;
        case 4:
          this._h = value;
          break;
        case 5:
          this._l = value;
          break;
        case 7:
          this._a = value;
          break;
      }
    }
    signed8(v) {
      return v > 127 ? v - 256 : v;
    }
    incR8Flags(index) {
      const old = index === 6 ? this.memory.readByte(this.hl) : this.getR8(index);
      const r = old + 1 & 255;
      this.flagZ = r === 0;
      this.flagN = false;
      this.flagH = (old & 15) === 15;
      if (index === 6) {
        this.memory.writeByte(this.hl, r);
        return 12;
      }
      this.setR8(index, r);
      return 4;
    }
    decR8Flags(index) {
      const old = index === 6 ? this.memory.readByte(this.hl) : this.getR8(index);
      const r = old - 1 & 255;
      this.flagZ = r === 0;
      this.flagN = true;
      this.flagH = (old & 15) === 0;
      if (index === 6) {
        this.memory.writeByte(this.hl, r);
        return 12;
      }
      this.setR8(index, r);
      return 4;
    }
    addHL16(val) {
      const hl = this.hl;
      const result = hl + val;
      this.flagN = false;
      this.flagH = (hl & 4095) + (val & 4095) > 4095;
      this.flagC = result > 65535;
      this.hl = result & 65535;
      return 8;
    }
    fetchByte() {
      const v = this.memory.readByte(this._pc);
      this._pc = this._pc + 1 & 65535;
      return v;
    }
    fetchWord() {
      const lo = this.fetchByte();
      const hi = this.fetchByte();
      return hi << 8 | lo;
    }
    pushWord(value) {
      this._sp = this._sp - 1 & 65535;
      this.memory.writeByte(this._sp, value >> 8 & 255);
      this._sp = this._sp - 1 & 65535;
      this.memory.writeByte(this._sp, value & 255);
    }
    popWord() {
      const lo = this.memory.readByte(this._sp);
      this._sp = this._sp + 1 & 65535;
      const hi = this.memory.readByte(this._sp);
      this._sp = this._sp + 1 & 65535;
      return hi << 8 | lo;
    }
    getPendingInterrupts() {
      const ie = this.memory.readByte(65535);
      const ifReg = this.memory.readByte(65295);
      return ie & ifReg & 31;
    }
    handleInterrupts() {
      const ifReg = this.memory.readByte(65295);
      const pending = this.getPendingInterrupts();
      if (pending === 0)
        return 0;
      this.halted = false;
      this.stopped = false;
      if (!this.ime)
        return 0;
      this.ime = false;
      this.imeDelay = 0;
      for (let bit = 0;bit < 5; bit++) {
        if (pending & 1 << bit) {
          this.memory.writeByte(65295, ifReg & ~(1 << bit));
          this.pushWord(this._pc);
          this._pc = 64 + bit * 8;
          return 20;
        }
      }
      return 0;
    }
    step() {
      if (this.hardLocked) {
        return 4;
      }
      if (this.stopped) {
        if (this.getPendingInterrupts() === 0) {
          return 4;
        }
        this.stopped = false;
      }
      const interruptCycles = this.handleInterrupts();
      if (interruptCycles !== 0)
        return interruptCycles;
      if (this.halted) {
        return 4;
      }
      const promoteIMEAfterInstruction = this.imeDelay > 0;
      const opcode = this.haltBug ? this.memory.readByte(this._pc) : this.fetchByte();
      this.haltBug = false;
      try {
        switch (opcode) {
          case 0:
            return 4;
          case 1:
            this.bc = this.fetchWord();
            return 12;
          case 7: {
            const bit7 = this._a >> 7 & 1;
            this._a = (this._a << 1 | bit7) & 255;
            this._f = bit7 ? 16 : 0;
            return 4;
          }
          case 15: {
            const bit0 = this._a & 1;
            this._a = (this._a >> 1 | bit0 << 7) & 255;
            this._f = bit0 ? 16 : 0;
            return 4;
          }
          case 23: {
            const oldCarry = this._f & 16 ? 1 : 0;
            const bit7 = this._a >> 7 & 1;
            this._a = (this._a << 1 | oldCarry) & 255;
            this._f = bit7 ? 16 : 0;
            return 4;
          }
          case 24: {
            const offset = this.fetchByte();
            this._pc = this._pc + this.signed8(offset) & 65535;
            return 12;
          }
          case 31: {
            const oldCarry = this._f & 16 ? 1 : 0;
            const bit0 = this._a & 1;
            this._a = (this._a >> 1 | oldCarry << 7) & 255;
            this._f = bit0 ? 16 : 0;
            return 4;
          }
          case 32: {
            const offset = this.fetchByte();
            if (!(this._f & 128)) {
              this._pc = this._pc + this.signed8(offset) & 65535;
              return 12;
            }
            return 8;
          }
          case 40: {
            const offset = this.fetchByte();
            if (this._f & 128) {
              this._pc = this._pc + this.signed8(offset) & 65535;
              return 12;
            }
            return 8;
          }
          case 48: {
            const offset = this.fetchByte();
            if (!(this._f & 16)) {
              this._pc = this._pc + this.signed8(offset) & 65535;
              return 12;
            }
            return 8;
          }
          case 56: {
            const offset = this.fetchByte();
            if (this._f & 16) {
              this._pc = this._pc + this.signed8(offset) & 65535;
              return 12;
            }
            return 8;
          }
          case 3:
            this.bc = this.bc + 1 & 65535;
            return 8;
          case 19:
            this.de = this.de + 1 & 65535;
            return 8;
          case 35:
            this.hl = this.hl + 1 & 65535;
            return 8;
          case 51:
            this._sp = this._sp + 1 & 65535;
            return 8;
          case 11:
            this.bc = this.bc - 1 & 65535;
            return 8;
          case 27:
            this.de = this.de - 1 & 65535;
            return 8;
          case 43:
            this.hl = this.hl - 1 & 65535;
            return 8;
          case 59:
            this._sp = this._sp - 1 & 65535;
            return 8;
          case 4:
            return this.incR8Flags(0);
          case 12:
            return this.incR8Flags(1);
          case 20:
            return this.incR8Flags(2);
          case 28:
            return this.incR8Flags(3);
          case 36:
            return this.incR8Flags(4);
          case 44:
            return this.incR8Flags(5);
          case 60:
            return this.incR8Flags(7);
          case 5:
            return this.decR8Flags(0);
          case 13:
            return this.decR8Flags(1);
          case 21:
            return this.decR8Flags(2);
          case 29:
            return this.decR8Flags(3);
          case 37:
            return this.decR8Flags(4);
          case 45:
            return this.decR8Flags(5);
          case 61:
            return this.decR8Flags(7);
          case 2:
            this.memory.writeByte(this.bc, this._a);
            return 8;
          case 6:
            this._b = this.fetchByte();
            return 8;
          case 8: {
            const addr08 = this.fetchWord();
            this.memory.writeByte(addr08, this._sp & 255);
            this.memory.writeByte(addr08 + 1 & 65535, this._sp >> 8 & 255);
            return 20;
          }
          case 10:
            this._a = this.memory.readByte(this.bc);
            return 8;
          case 14:
            this._c = this.fetchByte();
            return 8;
          case 16:
            this.fetchByte();
            this.stopped = true;
            return 4;
          case 17:
            this.de = this.fetchWord();
            return 12;
          case 18:
            this.memory.writeByte(this.de, this._a);
            return 8;
          case 22:
            this._d = this.fetchByte();
            return 8;
          case 26:
            this._a = this.memory.readByte(this.de);
            return 8;
          case 30:
            this._e = this.fetchByte();
            return 8;
          case 33:
            this.hl = this.fetchWord();
            return 12;
          case 34:
            this.memory.writeByte(this.hl, this._a);
            this.hl = this.hl + 1 & 65535;
            return 8;
          case 38:
            this._h = this.fetchByte();
            return 8;
          case 39: {
            let a = this._a;
            if (!this.flagN) {
              if (this.flagC || a > 153) {
                a += 96;
                this.flagC = true;
              }
              if (this.flagH || (a & 15) > 9) {
                a += 6;
              }
            } else {
              if (this.flagC) {
                a -= 96;
              }
              if (this.flagH) {
                a -= 6;
              }
            }
            a &= 255;
            this.flagZ = a === 0;
            this.flagH = false;
            this._a = a;
            return 4;
          }
          case 9: {
            const hl = this.hl;
            const val = this.bc;
            const result = hl + val;
            this.flagN = false;
            this.flagH = (hl & 4095) + (val & 4095) > 4095;
            this.flagC = result > 65535;
            this.hl = result & 65535;
            return 8;
          }
          case 25: {
            const hl = this.hl;
            const val = this.de;
            const result = hl + val;
            this.flagN = false;
            this.flagH = (hl & 4095) + (val & 4095) > 4095;
            this.flagC = result > 65535;
            this.hl = result & 65535;
            return 8;
          }
          case 41: {
            const hl = this.hl;
            const result = hl + hl;
            this.flagN = false;
            this.flagH = (hl & 4095) + (hl & 4095) > 4095;
            this.flagC = result > 65535;
            this.hl = result & 65535;
            return 8;
          }
          case 57: {
            const hl = this.hl;
            const val = this._sp;
            const result = hl + val;
            this.flagN = false;
            this.flagH = (hl & 4095) + (val & 4095) > 4095;
            this.flagC = result > 65535;
            this.hl = result & 65535;
            return 8;
          }
          case 42:
            this._a = this.memory.readByte(this.hl);
            this.hl = this.hl + 1 & 65535;
            return 8;
          case 46:
            this._l = this.fetchByte();
            return 8;
          case 47:
            this._a = ~this._a & 255;
            this.flagN = true;
            this.flagH = true;
            return 4;
          case 49:
            this._sp = this.fetchWord();
            return 12;
          case 50:
            this.memory.writeByte(this.hl, this._a);
            this.hl = this.hl - 1 & 65535;
            return 8;
          case 52: {
            const addr = this.hl;
            const val = this.memory.readByte(addr);
            const r = val + 1 & 255;
            this.flagZ = r === 0;
            this.flagN = false;
            this.flagH = (val & 15) === 15;
            this.memory.writeByte(addr, r);
            return 12;
          }
          case 53: {
            const addr = this.hl;
            const val = this.memory.readByte(addr);
            const r = val - 1 & 255;
            this.flagZ = r === 0;
            this.flagN = true;
            this.flagH = (val & 15) === 0;
            this.memory.writeByte(addr, r);
            return 12;
          }
          case 54:
            this.memory.writeByte(this.hl, this.fetchByte());
            return 12;
          case 55:
            this.flagN = false;
            this.flagH = false;
            this.flagC = true;
            return 4;
          case 58:
            this._a = this.memory.readByte(this.hl);
            this.hl = this.hl - 1 & 65535;
            return 8;
          case 62:
            this._a = this.fetchByte();
            return 8;
          case 63:
            this.flagN = false;
            this.flagH = false;
            this.flagC = !this.flagC;
            return 4;
          case 64:
            return 4;
          case 65:
            this._b = this._c;
            return 4;
          case 66:
            this._b = this._d;
            return 4;
          case 67:
            this._b = this._e;
            return 4;
          case 68:
            this._b = this._h;
            return 4;
          case 69:
            this._b = this._l;
            return 4;
          case 70:
            this._b = this.memory.readByte(this.hl);
            return 8;
          case 71:
            this._b = this._a;
            return 4;
          case 72:
            this._c = this._b;
            return 4;
          case 73:
            return 4;
          case 74:
            this._c = this._d;
            return 4;
          case 75:
            this._c = this._e;
            return 4;
          case 76:
            this._c = this._h;
            return 4;
          case 77:
            this._c = this._l;
            return 4;
          case 78:
            this._c = this.memory.readByte(this.hl);
            return 8;
          case 79:
            this._c = this._a;
            return 4;
          case 80:
            this._d = this._b;
            return 4;
          case 81:
            this._d = this._c;
            return 4;
          case 82:
            return 4;
          case 83:
            this._d = this._e;
            return 4;
          case 84:
            this._d = this._h;
            return 4;
          case 85:
            this._d = this._l;
            return 4;
          case 86:
            this._d = this.memory.readByte(this.hl);
            return 8;
          case 87:
            this._d = this._a;
            return 4;
          case 88:
            this._e = this._b;
            return 4;
          case 89:
            this._e = this._c;
            return 4;
          case 90:
            this._e = this._d;
            return 4;
          case 91:
            return 4;
          case 92:
            this._e = this._h;
            return 4;
          case 93:
            this._e = this._l;
            return 4;
          case 94:
            this._e = this.memory.readByte(this.hl);
            return 8;
          case 95:
            this._e = this._a;
            return 4;
          case 96:
            this._h = this._b;
            return 4;
          case 97:
            this._h = this._c;
            return 4;
          case 98:
            this._h = this._d;
            return 4;
          case 99:
            this._h = this._e;
            return 4;
          case 100:
            return 4;
          case 101:
            this._h = this._l;
            return 4;
          case 102:
            this._h = this.memory.readByte(this.hl);
            return 8;
          case 103:
            this._h = this._a;
            return 4;
          case 104:
            this._l = this._b;
            return 4;
          case 105:
            this._l = this._c;
            return 4;
          case 106:
            this._l = this._d;
            return 4;
          case 107:
            this._l = this._e;
            return 4;
          case 108:
            this._l = this._h;
            return 4;
          case 109:
            return 4;
          case 110:
            this._l = this.memory.readByte(this.hl);
            return 8;
          case 111:
            this._l = this._a;
            return 4;
          case 112:
            this.memory.writeByte(this.hl, this._b);
            return 8;
          case 113:
            this.memory.writeByte(this.hl, this._c);
            return 8;
          case 114:
            this.memory.writeByte(this.hl, this._d);
            return 8;
          case 115:
            this.memory.writeByte(this.hl, this._e);
            return 8;
          case 116:
            this.memory.writeByte(this.hl, this._h);
            return 8;
          case 117:
            this.memory.writeByte(this.hl, this._l);
            return 8;
          case 118: {
            if (!this.ime && this.getPendingInterrupts() !== 0) {
              this.haltBug = true;
              return 4;
            }
            this.halted = true;
            return 4;
          }
          case 119:
            this.memory.writeByte(this.hl, this._a);
            return 8;
          case 120:
            this._a = this._b;
            return 4;
          case 121:
            this._a = this._c;
            return 4;
          case 122:
            this._a = this._d;
            return 4;
          case 123:
            this._a = this._e;
            return 4;
          case 124:
            this._a = this._h;
            return 4;
          case 125:
            this._a = this._l;
            return 4;
          case 126:
            this._a = this.memory.readByte(this.hl);
            return 8;
          case 127:
            return 4;
          case 128:
          case 129:
          case 130:
          case 131:
          case 132:
          case 133:
          case 135: {
            const val = this.getR8(opcode & 7);
            const result = this._a + val;
            this.flagZ = (result & 255) === 0;
            this.flagN = false;
            this.flagH = (this._a & 15) + (val & 15) > 15;
            this.flagC = result > 255;
            this._a = result & 255;
            return 4;
          }
          case 134: {
            const val = this.memory.readByte(this.hl);
            const result = this._a + val;
            this.flagZ = (result & 255) === 0;
            this.flagN = false;
            this.flagH = (this._a & 15) + (val & 15) > 15;
            this.flagC = result > 255;
            this._a = result & 255;
            return 8;
          }
          case 136:
          case 137:
          case 138:
          case 139:
          case 140:
          case 141:
          case 143: {
            const val = this.getR8(opcode & 7);
            const carry = this.flagC ? 1 : 0;
            const result = this._a + val + carry;
            this.flagZ = (result & 255) === 0;
            this.flagN = false;
            this.flagH = (this._a & 15) + (val & 15) + carry > 15;
            this.flagC = result > 255;
            this._a = result & 255;
            return 4;
          }
          case 142: {
            const val = this.memory.readByte(this.hl);
            const carry = this.flagC ? 1 : 0;
            const result = this._a + val + carry;
            this.flagZ = (result & 255) === 0;
            this.flagN = false;
            this.flagH = (this._a & 15) + (val & 15) + carry > 15;
            this.flagC = result > 255;
            this._a = result & 255;
            return 8;
          }
          case 144:
          case 145:
          case 146:
          case 147:
          case 148:
          case 149:
          case 151: {
            const val = this.getR8(opcode & 7);
            const result = this._a - val;
            this.flagZ = (result & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15);
            this.flagC = this._a < val;
            this._a = result & 255;
            return 4;
          }
          case 150: {
            const val = this.memory.readByte(this.hl);
            const result = this._a - val;
            this.flagZ = (result & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15);
            this.flagC = this._a < val;
            this._a = result & 255;
            return 8;
          }
          case 152:
          case 153:
          case 154:
          case 155:
          case 156:
          case 157:
          case 159: {
            const val = this.getR8(opcode & 7);
            const carry = this.flagC ? 1 : 0;
            const result = this._a - val - carry;
            this.flagZ = (result & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15) + carry;
            this.flagC = this._a < val + carry;
            this._a = result & 255;
            return 4;
          }
          case 158: {
            const val = this.memory.readByte(this.hl);
            const carry = this.flagC ? 1 : 0;
            const result = this._a - val - carry;
            this.flagZ = (result & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15) + carry;
            this.flagC = this._a < val + carry;
            this._a = result & 255;
            return 8;
          }
          case 160:
          case 161:
          case 162:
          case 163:
          case 164:
          case 165:
          case 167: {
            this._a &= this.getR8(opcode & 7);
            this.flagZ = this._a === 0;
            this.flagN = false;
            this.flagH = true;
            this.flagC = false;
            return 4;
          }
          case 166: {
            this._a &= this.memory.readByte(this.hl);
            this.flagZ = this._a === 0;
            this.flagN = false;
            this.flagH = true;
            this.flagC = false;
            return 8;
          }
          case 168:
          case 169:
          case 170:
          case 171:
          case 172:
          case 173:
          case 175: {
            this._a ^= this.getR8(opcode & 7);
            this._f = this._a === 0 ? 128 : 0;
            return 4;
          }
          case 174: {
            this._a ^= this.memory.readByte(this.hl);
            this._f = this._a === 0 ? 128 : 0;
            return 8;
          }
          case 176:
          case 177:
          case 178:
          case 179:
          case 180:
          case 181:
          case 183: {
            this._a |= this.getR8(opcode & 7);
            this._f = this._a === 0 ? 128 : 0;
            return 4;
          }
          case 182: {
            this._a |= this.memory.readByte(this.hl);
            this._f = this._a === 0 ? 128 : 0;
            return 8;
          }
          case 184:
          case 185:
          case 186:
          case 187:
          case 188:
          case 189:
          case 191: {
            const val = this.getR8(opcode & 7);
            this.flagZ = (this._a - val & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15);
            this.flagC = this._a < val;
            return 4;
          }
          case 190: {
            const val = this.memory.readByte(this.hl);
            this.flagZ = (this._a - val & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15);
            this.flagC = this._a < val;
            return 8;
          }
          case 192:
            if (!(this._f & 128)) {
              this._pc = this.popWord();
              return 20;
            }
            return 8;
          case 193:
            this.bc = this.popWord();
            return 12;
          case 194: {
            const addrC2 = this.fetchWord();
            if (!(this._f & 128)) {
              this._pc = addrC2;
              return 16;
            }
            return 12;
          }
          case 195:
            this._pc = this.fetchWord();
            return 16;
          case 196: {
            const addrC4 = this.fetchWord();
            if (!(this._f & 128)) {
              this.pushWord(this._pc);
              this._pc = addrC4;
              return 24;
            }
            return 12;
          }
          case 197:
            this.pushWord(this.bc);
            return 16;
          case 198: {
            const val = this.fetchByte();
            const result = this._a + val;
            this.flagZ = (result & 255) === 0;
            this.flagN = false;
            this.flagH = (this._a & 15) + (val & 15) > 15;
            this.flagC = result > 255;
            this._a = result & 255;
            return 8;
          }
          case 199:
            this.pushWord(this._pc);
            this._pc = 0;
            return 16;
          case 200:
            if (this._f & 128) {
              this._pc = this.popWord();
              return 20;
            }
            return 8;
          case 201:
            this._pc = this.popWord();
            return 16;
          case 202: {
            const addrCA = this.fetchWord();
            if (this._f & 128) {
              this._pc = addrCA;
              return 16;
            }
            return 12;
          }
          case 203:
            return this.executeCB();
          case 204: {
            const addrCC = this.fetchWord();
            if (this._f & 128) {
              this.pushWord(this._pc);
              this._pc = addrCC;
              return 24;
            }
            return 12;
          }
          case 205: {
            const addrCD = this.fetchWord();
            this.pushWord(this._pc);
            this._pc = addrCD;
            return 24;
          }
          case 206: {
            const val = this.fetchByte();
            const carry = this.flagC ? 1 : 0;
            const result = this._a + val + carry;
            this.flagZ = (result & 255) === 0;
            this.flagN = false;
            this.flagH = (this._a & 15) + (val & 15) + carry > 15;
            this.flagC = result > 255;
            this._a = result & 255;
            return 8;
          }
          case 207:
            this.pushWord(this._pc);
            this._pc = 8;
            return 16;
          case 208:
            if (!(this._f & 16)) {
              this._pc = this.popWord();
              return 20;
            }
            return 8;
          case 209:
            this.de = this.popWord();
            return 12;
          case 210: {
            const addrD2 = this.fetchWord();
            if (!(this._f & 16)) {
              this._pc = addrD2;
              return 16;
            }
            return 12;
          }
          case 212: {
            const addrD4 = this.fetchWord();
            if (!(this._f & 16)) {
              this.pushWord(this._pc);
              this._pc = addrD4;
              return 24;
            }
            return 12;
          }
          case 213:
            this.pushWord(this.de);
            return 16;
          case 214: {
            const val = this.fetchByte();
            const result = this._a - val;
            this.flagZ = (result & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15);
            this.flagC = this._a < val;
            this._a = result & 255;
            return 8;
          }
          case 215:
            this.pushWord(this._pc);
            this._pc = 16;
            return 16;
          case 216:
            if (this._f & 16) {
              this._pc = this.popWord();
              return 20;
            }
            return 8;
          case 217:
            this._pc = this.popWord();
            this.ime = true;
            this.imeDelay = 0;
            return 16;
          case 218: {
            const addrDA = this.fetchWord();
            if (this._f & 16) {
              this._pc = addrDA;
              return 16;
            }
            return 12;
          }
          case 220: {
            const addrDC = this.fetchWord();
            if (this._f & 16) {
              this.pushWord(this._pc);
              this._pc = addrDC;
              return 24;
            }
            return 12;
          }
          case 222: {
            const val = this.fetchByte();
            const carry = this.flagC ? 1 : 0;
            const result = this._a - val - carry;
            this.flagZ = (result & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15) + carry;
            this.flagC = this._a < val + carry;
            this._a = result & 255;
            return 8;
          }
          case 223:
            this.pushWord(this._pc);
            this._pc = 24;
            return 16;
          case 224:
            this.memory.writeByte(65280 + this.fetchByte(), this._a);
            return 12;
          case 225:
            this.hl = this.popWord();
            return 12;
          case 226:
            this.memory.writeByte(65280 + this._c, this._a);
            return 8;
          case 229:
            this.pushWord(this.hl);
            return 16;
          case 230: {
            this._a &= this.fetchByte();
            this.flagZ = this._a === 0;
            this.flagN = false;
            this.flagH = true;
            this.flagC = false;
            return 8;
          }
          case 231:
            this.pushWord(this._pc);
            this._pc = 32;
            return 16;
          case 232: {
            const rawE8 = this.fetchByte();
            const signedE8 = this.signed8(rawE8);
            const resultE8 = this._sp + signedE8 & 65535;
            const spLoE8 = this._sp & 255;
            this._f = 0;
            if ((spLoE8 & 15) + (rawE8 & 15) & 16)
              this._f |= 32;
            if (spLoE8 + rawE8 & 256)
              this._f |= 16;
            this._sp = resultE8;
            return 16;
          }
          case 233:
            this._pc = this._h << 8 | this._l;
            return 4;
          case 234:
            this.memory.writeByte(this.fetchWord(), this._a);
            return 16;
          case 238: {
            this._a ^= this.fetchByte();
            this._f = this._a === 0 ? 128 : 0;
            return 8;
          }
          case 239:
            this.pushWord(this._pc);
            this._pc = 40;
            return 16;
          case 240:
            this._a = this.memory.readByte(65280 + this.fetchByte());
            return 12;
          case 241: {
            const valF1 = this.popWord();
            this._a = valF1 >> 8 & 255;
            this._f = valF1 & 240;
            return 12;
          }
          case 242:
            this._a = this.memory.readByte(65280 + this._c);
            return 8;
          case 243:
            this.ime = false;
            this.imeDelay = 0;
            return 4;
          case 245:
            this.pushWord(this.af);
            return 16;
          case 246: {
            this._a |= this.fetchByte();
            this._f = this._a === 0 ? 128 : 0;
            return 8;
          }
          case 247:
            this.pushWord(this._pc);
            this._pc = 48;
            return 16;
          case 248: {
            const offsetF8 = this.fetchByte();
            const signedF8 = (offsetF8 ^ 128) - 128;
            const resultF8 = this._sp + signedF8 & 65535;
            const spLo = this._sp & 255;
            const offLo = offsetF8 & 255;
            this._f = 0;
            if ((spLo & 15) + (offLo & 15) > 15)
              this._f |= 32;
            if (spLo + offLo > 255)
              this._f |= 16;
            this.hl = resultF8;
            return 12;
          }
          case 249:
            this._sp = this.hl;
            return 8;
          case 250:
            this._a = this.memory.readByte(this.fetchWord());
            return 16;
          case 251:
            this.imeDelay = 1;
            return 4;
          case 254: {
            const val = this.fetchByte();
            this.flagZ = (this._a - val & 255) === 0;
            this.flagN = true;
            this.flagH = (this._a & 15) < (val & 15);
            this.flagC = this._a < val;
            return 8;
          }
          case 255:
            this.pushWord(this._pc);
            this._pc = 56;
            return 16;
          default:
            if (CPU.ILLEGAL_OPCODES.has(opcode)) {
              this.hardLocked = true;
              return 4;
            }
            throw new Error(`Unimplemented opcode: 0x${opcode.toString(16).toUpperCase().padStart(2, "0")} at 0x${(this._pc - 1).toString(16).toUpperCase().padStart(4, "0")}`);
        }
      } finally {
        if (promoteIMEAfterInstruction && this.imeDelay > 0) {
          this.imeDelay--;
          if (this.imeDelay === 0) {
            this.ime = true;
          }
        }
      }
    }
    getCBTarget(index) {
      switch (index) {
        case 0:
          return this._b;
        case 1:
          return this._c;
        case 2:
          return this._d;
        case 3:
          return this._e;
        case 4:
          return this._h;
        case 5:
          return this._l;
        case 6:
          return this.memory.readByte(this._h << 8 | this._l);
        case 7:
          return this._a;
        default:
          return 0;
      }
    }
    setCBTarget(index, value) {
      value &= 255;
      switch (index) {
        case 0:
          this._b = value;
          break;
        case 1:
          this._c = value;
          break;
        case 2:
          this._d = value;
          break;
        case 3:
          this._e = value;
          break;
        case 4:
          this._h = value;
          break;
        case 5:
          this._l = value;
          break;
        case 6:
          this.memory.writeByte(this._h << 8 | this._l, value);
          break;
        case 7:
          this._a = value;
          break;
      }
    }
    executeCB() {
      const op = this.fetchByte();
      const target = op & 7;
      const isHL = target === 6;
      if (op < 64) {
        let value = this.getCBTarget(target);
        let result;
        let carry;
        switch (op & 248) {
          case 0: {
            carry = (value & 128) !== 0;
            result = (value << 1 | (carry ? 1 : 0)) & 255;
            break;
          }
          case 8: {
            carry = (value & 1) !== 0;
            result = (value >> 1 | (carry ? 128 : 0)) & 255;
            break;
          }
          case 16: {
            const oldCarry = this.flagC ? 1 : 0;
            carry = (value & 128) !== 0;
            result = (value << 1 | oldCarry) & 255;
            break;
          }
          case 24: {
            const oldCarry = this.flagC ? 1 : 0;
            carry = (value & 1) !== 0;
            result = (value >> 1 | oldCarry << 7) & 255;
            break;
          }
          case 32: {
            carry = (value & 128) !== 0;
            result = value << 1 & 255;
            break;
          }
          case 40: {
            carry = (value & 1) !== 0;
            result = (value >> 1 | value & 128) & 255;
            break;
          }
          case 48: {
            carry = false;
            result = (value & 15) << 4 | (value & 240) >> 4;
            break;
          }
          case 56: {
            carry = (value & 1) !== 0;
            result = value >> 1 & 255;
            break;
          }
          default:
            throw new Error(`Unreachable CB opcode: 0x${op.toString(16)}`);
        }
        this.setCBTarget(target, result);
        this._f = (result === 0 ? 128 : 0) | (carry ? 16 : 0);
        return isHL ? 16 : 8;
      }
      if (op < 128) {
        const bit = op >> 3 & 7;
        const value = this.getCBTarget(target);
        const isZero = (value & 1 << bit) === 0;
        this._f = (isZero ? 128 : 0) | 32 | this._f & 16;
        return isHL ? 12 : 8;
      }
      if (op < 192) {
        const bit = op >> 3 & 7;
        const value = this.getCBTarget(target);
        this.setCBTarget(target, value & ~(1 << bit));
        return isHL ? 16 : 8;
      }
      const bit = op >> 3 & 7;
      const value = this.getCBTarget(target);
      this.setCBTarget(target, value | 1 << bit);
      return isHL ? 16 : 8;
    }
    serialize() {
      const data = new Uint8Array(13);
      data[0] = this._a;
      data[1] = this._f;
      data[2] = this._b;
      data[3] = this._c;
      data[4] = this._d;
      data[5] = this._e;
      data[6] = this._h;
      data[7] = this._l;
      data[8] = this._sp >> 8 & 255;
      data[9] = this._sp & 255;
      data[10] = this._pc >> 8 & 255;
      data[11] = this._pc & 255;
      data[12] = (this.ime ? 1 : 0) | (this.halted ? 2 : 0) | (this.imeDelay > 0 ? 4 : 0) | (this.stopped ? 8 : 0) | (this.haltBug ? 16 : 0) | (this.hardLocked ? 32 : 0);
      return data;
    }
    static deserialize(data, memory) {
      if (data.length < 13) {
        throw new Error(`CPU state buffer too short: expected 13 bytes, got ${data.length}`);
      }
      const cpu = new CPU(memory);
      cpu._a = data[0];
      cpu._f = data[1] & 240;
      cpu._b = data[2];
      cpu._c = data[3];
      cpu._d = data[4];
      cpu._e = data[5];
      cpu._h = data[6];
      cpu._l = data[7];
      cpu._sp = data[8] << 8 | data[9];
      cpu._pc = data[10] << 8 | data[11];
      cpu.ime = (data[12] & 1) !== 0;
      cpu.halted = (data[12] & 2) !== 0;
      cpu.imeDelay = (data[12] & 4) !== 0 ? 1 : 0;
      cpu.stopped = (data[12] & 8) !== 0;
      cpu.haltBug = (data[12] & 16) !== 0;
      cpu.hardLocked = (data[12] & 32) !== 0;
      return cpu;
    }
  }

  // gboy.ts/src/mmu.ts
  var ROM_SIZE = 32768;
  var VRAM_SIZE = 8192;
  var ERAM_SIZE = 8192;
  var WRAM_SIZE = 8192;
  var OAM_SIZE = 160;
  var IO_SIZE = 128;
  var HRAM_SIZE = 127;
  var EXPECTED_SERIALIZE_SIZE = VRAM_SIZE + ERAM_SIZE + WRAM_SIZE + OAM_SIZE + IO_SIZE + HRAM_SIZE + 1;

  class MMU {
    rom;
    vram;
    eram;
    wram;
    oam;
    io;
    hram;
    ie;
    timer = null;
    joypad = null;
    cartridge = null;
    apu = null;
    ppu = null;
    constructor() {
      this.rom = new Uint8Array(ROM_SIZE);
      this.vram = new Uint8Array(VRAM_SIZE);
      this.eram = new Uint8Array(ERAM_SIZE);
      this.wram = new Uint8Array(WRAM_SIZE);
      this.oam = new Uint8Array(OAM_SIZE);
      this.io = new Uint8Array(IO_SIZE);
      this.hram = new Uint8Array(HRAM_SIZE);
      this.ie = 0;
    }
    readByte(address) {
      address &= 65535;
      if (address <= 32767) {
        if (this.cartridge)
          return this.cartridge.readByte(address);
        return this.rom[address];
      }
      if (address <= 40959) {
        if (this.ppu && this.ppu.mode === 3)
          return 255;
        return this.vram[address - 32768];
      }
      if (address <= 49151) {
        if (this.cartridge)
          return this.cartridge.readByte(address);
        return this.eram[address - 40960];
      }
      if (address <= 57343) {
        return this.wram[address - 49152];
      }
      if (address <= 65023) {
        return this.wram[address - 57344];
      }
      if (address <= 65183) {
        if (this.ppu && (this.ppu.mode === 2 || this.ppu.mode === 3))
          return 255;
        return this.oam[address - 65024];
      }
      if (address <= 65279) {
        return 255;
      }
      if (address <= 65407) {
        if (address === 65280) {
          if (this.joypad) {
            return this.joypad.read(this.io[0]);
          }
          return 192 | this.io[0] & 48 | 15;
        }
        if (address >= 65284 && address <= 65287 && this.timer) {
          return this.timer.readRegister(address);
        }
        if (address >= 65296 && address <= 65343 && this.apu) {
          return this.apu.readRegister(address);
        }
        if (address === 65295) {
          return this.io[address - 65280] | 224;
        }
        if (address === 65345) {
          return this.io[address - 65280] | 128;
        }
        return this.io[address - 65280];
      }
      if (address <= 65534) {
        return this.hram[address - 65408];
      }
      return this.ie;
    }
    writeByte(address, value) {
      address &= 65535;
      value &= 255;
      if (address <= 32767) {
        if (this.cartridge) {
          this.cartridge.writeByte(address, value);
        }
        return;
      }
      if (address <= 40959) {
        if (this.ppu && this.ppu.mode === 3)
          return;
        this.vram[address - 32768] = value;
        return;
      }
      if (address <= 49151) {
        if (this.cartridge) {
          this.cartridge.writeByte(address, value);
        } else {
          this.eram[address - 40960] = value;
        }
        return;
      }
      if (address <= 57343) {
        this.wram[address - 49152] = value;
        return;
      }
      if (address <= 65023) {
        this.wram[address - 57344] = value;
        return;
      }
      if (address <= 65183) {
        if (this.ppu && (this.ppu.mode === 2 || this.ppu.mode === 3))
          return;
        this.oam[address - 65024] = value;
        return;
      }
      if (address <= 65279) {
        return;
      }
      if (address <= 65407) {
        if (address === 65348) {
          this.io[address - 65280] = 0;
          return;
        }
        if (address === 65350) {
          this.io[address - 65280] = value;
          const sourceBase = value << 8 & 65535;
          for (let i = 0;i < OAM_SIZE; i++) {
            this.oam[i] = this.readByte(sourceBase + i & 65535);
          }
          return;
        }
        if (address >= 65284 && address <= 65287) {
          if (this.timer) {
            this.timer.writeRegister(address, value);
          }
          if (address === 65284) {
            this.io[address - 65280] = 0;
          } else {
            this.io[address - 65280] = value;
          }
          return;
        }
        if (address >= 65296 && address <= 65343 && this.apu) {
          this.io[address - 65280] = value;
          this.apu.writeRegister(address, value);
          return;
        }
        if (address === 65280) {
          this.io[0] = this.io[0] & ~48 | value & 48;
          if (this.joypad) {
            this.joypad.writeSelect(value);
          }
          return;
        }
        this.io[address - 65280] = value;
        return;
      }
      if (address <= 65534) {
        this.hram[address - 65408] = value;
        return;
      }
      this.ie = value;
    }
    setLY(value) {
      this.io[68] = value & 255;
    }
    readWord(address) {
      const lo = this.readByte(address);
      const hi = this.readByte(address + 1);
      return hi << 8 | lo;
    }
    writeWord(address, value) {
      value &= 65535;
      this.writeByte(address, value & 255);
      this.writeByte(address + 1, value >> 8 & 255);
    }
    loadROM(data) {
      this.rom = new Uint8Array(ROM_SIZE);
      const length = Math.min(data.length, ROM_SIZE);
      this.rom.set(data.subarray(0, length));
    }
    serialize() {
      const buffer = new Uint8Array(EXPECTED_SERIALIZE_SIZE);
      let offset = 0;
      buffer.set(this.vram, offset);
      offset += VRAM_SIZE;
      buffer.set(this.eram, offset);
      offset += ERAM_SIZE;
      buffer.set(this.wram, offset);
      offset += WRAM_SIZE;
      buffer.set(this.oam, offset);
      offset += OAM_SIZE;
      buffer.set(this.io, offset);
      offset += IO_SIZE;
      buffer.set(this.hram, offset);
      offset += HRAM_SIZE;
      buffer[offset] = this.ie;
      return buffer;
    }
    static deserialize(data, rom) {
      if (data.length < EXPECTED_SERIALIZE_SIZE) {
        throw new Error(`MMU state buffer too short: expected ${EXPECTED_SERIALIZE_SIZE} bytes, got ${data.length}`);
      }
      const mmu = new MMU;
      let offset = 0;
      mmu.vram = new Uint8Array(VRAM_SIZE);
      mmu.vram.set(data.subarray(offset, offset + VRAM_SIZE));
      offset += VRAM_SIZE;
      mmu.eram = new Uint8Array(ERAM_SIZE);
      mmu.eram.set(data.subarray(offset, offset + ERAM_SIZE));
      offset += ERAM_SIZE;
      mmu.wram = new Uint8Array(WRAM_SIZE);
      mmu.wram.set(data.subarray(offset, offset + WRAM_SIZE));
      offset += WRAM_SIZE;
      mmu.oam = new Uint8Array(OAM_SIZE);
      mmu.oam.set(data.subarray(offset, offset + OAM_SIZE));
      offset += OAM_SIZE;
      mmu.io = new Uint8Array(IO_SIZE);
      mmu.io.set(data.subarray(offset, offset + IO_SIZE));
      offset += IO_SIZE;
      mmu.hram = new Uint8Array(HRAM_SIZE);
      mmu.hram.set(data.subarray(offset, offset + HRAM_SIZE));
      offset += HRAM_SIZE;
      mmu.ie = data[offset];
      if (rom) {
        mmu.loadROM(rom);
      }
      return mmu;
    }
  }

  // gboy.ts/src/ppu.ts
  var GB_SHADES = [255, 192, 96, 0];
  var OAM_SCAN_CYCLES = 80;
  var PIXEL_TRANSFER_CYCLES = 172;
  var HBLANK_CYCLES = 204;
  var SCANLINE_CYCLES = 456;

  class PPU {
    memory;
    modeClock = 0;
    _mode = 2;
    _line = 0;
    _framebuffer;
    lcdEnabled = false;
    statInterruptSignal = false;
    constructor(memory) {
      this.memory = memory;
      this._framebuffer = new Uint8Array(160 * 144 * 4);
      this._framebuffer.fill(255);
    }
    get mode() {
      return this._mode;
    }
    get line() {
      return this._line;
    }
    getFramebuffer() {
      return this._framebuffer;
    }
    writeLY(value) {
      if (this.memory.setLY) {
        this.memory.setLY(value);
        return;
      }
      this.memory.writeByte(65348, value);
    }
    tick(tCycles) {
      let vblank = false;
      let stat = false;
      const lcdEnabled = (this.memory.readByte(65344) & 128) !== 0;
      if (!lcdEnabled) {
        this.lcdEnabled = false;
        this.modeClock = 0;
        this._mode = 0;
        this._line = 0;
        this._windowLineCounter = 0;
        this.writeLY(0);
        this.writeStat();
        this.statInterruptSignal = false;
        return { requestVBlankInterrupt: false, requestStatInterrupt: false };
      }
      if (!this.lcdEnabled) {
        this.lcdEnabled = true;
        this.modeClock = 0;
        this._mode = 2;
        this._line = 0;
        this._windowLineCounter = 0;
        this.writeLY(0);
        this.writeStat();
        if (this.updateStatInterruptEdge()) {
          stat = true;
        }
      }
      this.writeStat();
      if (this.updateStatInterruptEdge()) {
        stat = true;
      }
      this.modeClock += tCycles;
      let progressed = true;
      while (progressed) {
        progressed = false;
        switch (this._mode) {
          case 2:
            if (this.modeClock >= OAM_SCAN_CYCLES) {
              this.modeClock -= OAM_SCAN_CYCLES;
              this._mode = 3;
              this.writeStat();
              if (this.updateStatInterruptEdge()) {
                stat = true;
              }
              progressed = true;
            }
            break;
          case 3:
            if (this.modeClock >= PIXEL_TRANSFER_CYCLES) {
              this.modeClock -= PIXEL_TRANSFER_CYCLES;
              this._mode = 0;
              this.renderScanline();
              this.writeStat();
              if (this.updateStatInterruptEdge()) {
                stat = true;
              }
              progressed = true;
            }
            break;
          case 0:
            if (this.modeClock >= HBLANK_CYCLES) {
              this.modeClock -= HBLANK_CYCLES;
              this._line++;
              if (this._line === 144) {
                this._mode = 1;
                vblank = true;
              } else {
                this._mode = 2;
              }
              this.writeLY(this._line);
              this.writeStat();
              if (this.updateStatInterruptEdge()) {
                stat = true;
              }
              progressed = true;
            }
            break;
          case 1:
            if (this.modeClock >= SCANLINE_CYCLES) {
              this.modeClock -= SCANLINE_CYCLES;
              this._line++;
              if (this._line > 153) {
                this._line = 0;
                this._mode = 2;
                this._windowLineCounter = 0;
              }
              this.writeLY(this._line);
              this.writeStat();
              if (this.updateStatInterruptEdge()) {
                stat = true;
              }
              progressed = true;
            }
            break;
        }
      }
      return { requestVBlankInterrupt: vblank, requestStatInterrupt: stat };
    }
    writeStat() {
      const current = this.memory.readByte(65345);
      const lycFlag = this._line === this.memory.readByte(65349) ? 4 : 0;
      this.memory.writeByte(65345, current & 248 | lycFlag | this._mode);
    }
    updateStatInterruptEdge() {
      const stat = this.memory.readByte(65345);
      const lycSource = (stat & 64) !== 0 && (stat & 4) !== 0;
      let modeSource = false;
      if (this._mode === 0)
        modeSource = (stat & 8) !== 0;
      else if (this._mode === 1)
        modeSource = (stat & 16) !== 0;
      else if (this._mode === 2)
        modeSource = (stat & 32) !== 0;
      const signal = lycSource || modeSource;
      const risingEdge = signal && !this.statInterruptSignal;
      this.statInterruptSignal = signal;
      return risingEdge;
    }
    bgColorIdx = new Uint8Array(160);
    spriteBuffer = Array.from({ length: 10 }, () => ({ x: 0, y: 0, tile: 0, flags: 0, oamIdx: 0 }));
    spriteCount = 0;
    cachedBGP = -1;
    cachedBGPalette = [255, 192, 96, 0];
    cachedOBP0 = -1;
    cachedOBP0Palette = [255, 192, 96, 0];
    cachedOBP1 = -1;
    cachedOBP1Palette = [255, 192, 96, 0];
    _windowLineCounter = 0;
    renderScanline() {
      const lcdc = this.memory.readByte(65344);
      const fbOffset = this._line * 160 * 4;
      if (!(lcdc & 1)) {
        for (let x = 0;x < 160; x++) {
          const i = fbOffset + x * 4;
          this._framebuffer[i] = 255;
          this._framebuffer[i + 1] = 255;
          this._framebuffer[i + 2] = 255;
          this._framebuffer[i + 3] = 255;
          this.bgColorIdx[x] = 0;
        }
      } else {
        this.renderBG(lcdc, fbOffset);
        this.renderWindow(lcdc, fbOffset);
      }
      if (lcdc & 2) {
        this.renderSprites(lcdc, fbOffset);
      }
    }
    renderBG(lcdc, fbOffset) {
      const scy = this.memory.readByte(65346);
      const scx = this.memory.readByte(65347);
      const bgp = this.memory.readByte(65351);
      const tileDataSigned = !(lcdc & 16);
      const tileMapBase = lcdc & 8 ? 39936 : 38912;
      const palette = this.getCachedBGPalette(bgp);
      const y = this._line + scy & 255;
      const tileRow = y >> 3 & 31;
      const tileYOffset = y & 7;
      let cachedTileCol = -1;
      let lo = 0;
      let hi = 0;
      for (let px = 0;px < 160; px++) {
        const x = px + scx & 255;
        const tileCol = x >> 3 & 31;
        if (tileCol !== cachedTileCol) {
          cachedTileCol = tileCol;
          const tileIndex = this.memory.readByte(tileMapBase + tileRow * 32 + tileCol);
          const tileAddr = this.tileAddress(tileIndex, tileDataSigned);
          lo = this.memory.readByte(tileAddr + tileYOffset * 2);
          hi = this.memory.readByte(tileAddr + tileYOffset * 2 + 1);
        }
        const tileXBit = 7 - (x & 7);
        const colorIdx = (hi >> tileXBit & 1) << 1 | lo >> tileXBit & 1;
        this.bgColorIdx[px] = colorIdx;
        const shade = palette[colorIdx];
        const i = fbOffset + px * 4;
        this._framebuffer[i] = shade;
        this._framebuffer[i + 1] = shade;
        this._framebuffer[i + 2] = shade;
        this._framebuffer[i + 3] = 255;
      }
    }
    renderWindow(lcdc, fbOffset) {
      if (!(lcdc & 32))
        return;
      const wy = this.memory.readByte(65354);
      const wx = this.memory.readByte(65355) - 7;
      if (this._line < wy)
        return;
      const bgp = this.memory.readByte(65351);
      const tileDataSigned = !(lcdc & 16);
      const windowMapBase = lcdc & 64 ? 39936 : 38912;
      const palette = this.getCachedBGPalette(bgp);
      const windowLine = this._windowLineCounter;
      const tileRow = windowLine >> 3 & 31;
      const tileYOffset = windowLine & 7;
      let renderedPixel = false;
      let cachedTileCol = -1;
      let lo = 0;
      let hi = 0;
      for (let px = 0;px < 160; px++) {
        if (px < wx)
          continue;
        renderedPixel = true;
        const windowX = px - wx;
        const tileCol = windowX >> 3 & 31;
        if (tileCol !== cachedTileCol) {
          cachedTileCol = tileCol;
          const tileIndex = this.memory.readByte(windowMapBase + tileRow * 32 + tileCol);
          const tileAddr = this.tileAddress(tileIndex, tileDataSigned);
          lo = this.memory.readByte(tileAddr + tileYOffset * 2);
          hi = this.memory.readByte(tileAddr + tileYOffset * 2 + 1);
        }
        const tileXBit = 7 - (windowX & 7);
        const colorIdx = (hi >> tileXBit & 1) << 1 | lo >> tileXBit & 1;
        this.bgColorIdx[px] = colorIdx;
        const shade = palette[colorIdx];
        const i = fbOffset + px * 4;
        this._framebuffer[i] = shade;
        this._framebuffer[i + 1] = shade;
        this._framebuffer[i + 2] = shade;
        this._framebuffer[i + 3] = 255;
      }
      if (renderedPixel) {
        this._windowLineCounter++;
      }
    }
    renderSprites(lcdc, fbOffset) {
      const tallSprites = (lcdc & 4) !== 0;
      const spriteHeight = tallSprites ? 16 : 8;
      const obp0 = this.memory.readByte(65352);
      const obp1 = this.memory.readByte(65353);
      if (obp0 !== this.cachedOBP0) {
        this.cachedOBP0 = obp0;
        this.cachedOBP0Palette = this.decodePalette(obp0);
      }
      if (obp1 !== this.cachedOBP1) {
        this.cachedOBP1 = obp1;
        this.cachedOBP1Palette = this.decodePalette(obp1);
      }
      const palette0 = this.cachedOBP0Palette;
      const palette1 = this.cachedOBP1Palette;
      this.spriteCount = 0;
      for (let i = 0;i < 40 && this.spriteCount < 10; i++) {
        const oamAddr = 65024 + i * 4;
        const sy = this.memory.readByte(oamAddr) - 16;
        const sx = this.memory.readByte(oamAddr + 1) - 8;
        if (this._line >= sy && this._line < sy + spriteHeight) {
          const entry = this.spriteBuffer[this.spriteCount];
          entry.x = sx;
          entry.y = sy;
          entry.tile = this.memory.readByte(oamAddr + 2);
          entry.flags = this.memory.readByte(oamAddr + 3);
          entry.oamIdx = i;
          this.spriteCount++;
        }
      }
      const sprites = this.spriteBuffer;
      const count = this.spriteCount;
      for (let i = 1;i < count; i++) {
        const tmp = sprites[i];
        let j = i - 1;
        while (j >= 0 && (sprites[j].x > tmp.x || sprites[j].x === tmp.x && sprites[j].oamIdx > tmp.oamIdx)) {
          sprites[j + 1] = sprites[j];
          j--;
        }
        sprites[j + 1] = tmp;
      }
      for (let si = count - 1;si >= 0; si--) {
        const sprite = sprites[si];
        const { x: sx, y: sy, flags } = sprite;
        let tileIdx = sprite.tile;
        const flipX = (flags & 32) !== 0;
        const flipY = (flags & 64) !== 0;
        const behindBG = (flags & 128) !== 0;
        const palette = flags & 16 ? palette1 : palette0;
        if (tallSprites) {
          tileIdx &= 254;
        }
        let row = this._line - sy;
        if (flipY) {
          row = spriteHeight - 1 - row;
        }
        const tileAddr = 32768 + tileIdx * 16 + row * 2;
        const lo = this.memory.readByte(tileAddr);
        const hi = this.memory.readByte(tileAddr + 1);
        for (let px = 0;px < 8; px++) {
          const screenX = sx + px;
          if (screenX < 0 || screenX >= 160)
            continue;
          const bit = flipX ? px : 7 - px;
          const colorIdx = (hi >> bit & 1) << 1 | lo >> bit & 1;
          if (colorIdx === 0)
            continue;
          if (behindBG && this.bgColorIdx[screenX] !== 0)
            continue;
          const shade = palette[colorIdx];
          const i = fbOffset + screenX * 4;
          this._framebuffer[i] = shade;
          this._framebuffer[i + 1] = shade;
          this._framebuffer[i + 2] = shade;
          this._framebuffer[i + 3] = 255;
        }
      }
    }
    tileAddress(tileIndex, signed) {
      if (signed) {
        const s = tileIndex > 127 ? tileIndex - 256 : tileIndex;
        return 36864 + s * 16;
      }
      return 32768 + tileIndex * 16;
    }
    decodePalette(reg) {
      return [
        this.shade(reg & 3),
        this.shade(reg >> 2 & 3),
        this.shade(reg >> 4 & 3),
        this.shade(reg >> 6 & 3)
      ];
    }
    getCachedBGPalette(bgp) {
      if (bgp !== this.cachedBGP) {
        this.cachedBGP = bgp;
        this.cachedBGPalette = this.decodePalette(bgp);
      }
      return this.cachedBGPalette;
    }
    shade(colorValue) {
      return GB_SHADES[colorValue & 3];
    }
    reset() {
      this.modeClock = 0;
      this._mode = 2;
      this._line = 0;
      this.lcdEnabled = false;
      this.statInterruptSignal = false;
      this._windowLineCounter = 0;
      this._framebuffer.fill(255);
      this.bgColorIdx.fill(0);
      this.spriteCount = 0;
      this.cachedBGP = -1;
      this.cachedOBP0 = -1;
      this.cachedOBP1 = -1;
    }
    static HEADER_SIZE = 7;
    static FRAMEBUFFER_SIZE = 160 * 144 * 4;
    serialize() {
      const data = new Uint8Array(PPU.HEADER_SIZE + this._framebuffer.length);
      data[0] = this._mode;
      data[1] = this._line;
      data[2] = this.modeClock >> 8 & 255;
      data[3] = this.modeClock & 255;
      data[4] = this.lcdEnabled ? 1 : 0;
      data[5] = this.statInterruptSignal ? 1 : 0;
      data[6] = this._windowLineCounter;
      data.set(this._framebuffer, PPU.HEADER_SIZE);
      return data;
    }
    static deserialize(data, memory) {
      const expectedSize = PPU.HEADER_SIZE + PPU.FRAMEBUFFER_SIZE;
      if (data.length < expectedSize) {
        throw new Error(`PPU state buffer too short: expected ${expectedSize} bytes, got ${data.length}`);
      }
      const ppu = new PPU(memory);
      const rawMode = data[0];
      if (rawMode > 3) {
        throw new Error(`Invalid PPU mode in save state: ${rawMode}`);
      }
      ppu._mode = rawMode;
      ppu._line = data[1];
      ppu.modeClock = data[2] << 8 | data[3];
      ppu.lcdEnabled = data[4] === 1;
      ppu.statInterruptSignal = data[5] === 1;
      ppu._windowLineCounter = data[6];
      ppu._framebuffer.set(data.subarray(PPU.HEADER_SIZE, PPU.HEADER_SIZE + PPU.FRAMEBUFFER_SIZE));
      return ppu;
    }
  }

  // gboy.ts/src/timer.ts
  var DIV = 65284;
  var TIMA = 65285;
  var TMA = 65286;
  var TAC = 65287;
  var TIMER_STATE_SIZE = 12;
  var TAC_BIT_BY_SELECT = [7, 1, 3, 5];

  class Timer {
    systemCounter = 0;
    subCycleCounter = 0;
    tima = 0;
    tma = 0;
    tac = 0;
    reloadDelay = -1;
    currentTimerSignal(counter = this.systemCounter) {
      if ((this.tac & 4) === 0)
        return false;
      const bit = TAC_BIT_BY_SELECT[this.tac & 3];
      return (counter >> bit & 1) !== 0;
    }
    incrementTima() {
      if (this.tima === 255) {
        this.tima = 0;
        this.reloadDelay = 1;
        return;
      }
      this.tima = this.tima + 1 & 255;
    }
    applySignalTransition(oldSignal, newSignal) {
      if (oldSignal && !newSignal) {
        this.incrementTima();
      }
    }
    advanceReloadPipeline() {
      if (this.reloadDelay > 0) {
        this.reloadDelay--;
      }
    }
    tickMcycle() {
      let requestInterrupt = false;
      const oldSignal = this.currentTimerSignal();
      this.systemCounter = this.systemCounter + 1 & 65535;
      const newSignal = this.currentTimerSignal();
      this.applySignalTransition(oldSignal, newSignal);
      if (this.reloadDelay > 0) {
        this.reloadDelay--;
      } else if (this.reloadDelay === 0) {
        this.tima = this.tma;
        this.reloadDelay = -1;
        requestInterrupt = true;
      }
      return requestInterrupt;
    }
    tick(tCycles) {
      let requestInterrupt = false;
      for (let i = 0;i < tCycles; i++) {
        this.subCycleCounter++;
        if (this.subCycleCounter === 4) {
          this.subCycleCounter = 0;
          if (this.tickMcycle()) {
            requestInterrupt = true;
          }
        }
      }
      return requestInterrupt;
    }
    readRegister(address) {
      switch (address) {
        case DIV:
          return this.systemCounter >> 6 & 255;
        case TIMA:
          return this.tima;
        case TMA:
          return this.tma;
        case TAC:
          return this.tac | 248;
        default:
          return 255;
      }
    }
    writeRegister(address, value) {
      value &= 255;
      switch (address) {
        case DIV: {
          const oldSignal = this.currentTimerSignal();
          this.systemCounter = 0;
          this.subCycleCounter = 0;
          const newSignal = this.currentTimerSignal();
          this.applySignalTransition(oldSignal, newSignal);
          this.advanceReloadPipeline();
          break;
        }
        case TIMA:
          this.tima = value;
          if (this.reloadDelay >= 0) {
            this.reloadDelay = -1;
          }
          break;
        case TMA:
          this.tma = value;
          if (this.reloadDelay === 0) {
            this.tima = value;
          }
          break;
        case TAC: {
          const oldSignal = this.currentTimerSignal();
          this.tac = value & 7;
          const newSignal = this.currentTimerSignal();
          this.applySignalTransition(oldSignal, newSignal);
          this.advanceReloadPipeline();
          break;
        }
      }
    }
    reset() {
      this.systemCounter = 0;
      this.subCycleCounter = 0;
      this.tima = 0;
      this.tma = 0;
      this.tac = 0;
      this.reloadDelay = -1;
    }
    serialize() {
      const buffer = new Uint8Array(TIMER_STATE_SIZE);
      const view = new DataView(buffer.buffer);
      view.setUint16(0, this.systemCounter, true);
      buffer[2] = this.subCycleCounter & 3;
      buffer[3] = this.tima;
      buffer[4] = this.tma;
      buffer[5] = this.tac;
      buffer[6] = this.reloadDelay + 1 & 255;
      return buffer;
    }
    static deserialize(data) {
      if (data.length < TIMER_STATE_SIZE) {
        throw new Error(`Timer state buffer too short: expected ${TIMER_STATE_SIZE} bytes, got ${data.length}`);
      }
      const timer = new Timer;
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      timer.systemCounter = view.getUint16(0, true);
      timer.subCycleCounter = data[2] & 3;
      timer.tima = data[3];
      timer.tma = data[4];
      timer.tac = data[5] & 7;
      timer.reloadDelay = (data[6] & 255) - 1;
      return timer;
    }
  }

  // gboy.ts/src/input.ts
  var Button;
  ((Button) => {
    Button[Button["Right"] = 0] = "Right";
    Button[Button["Left"] = 1] = "Left";
    Button[Button["Up"] = 2] = "Up";
    Button[Button["Down"] = 3] = "Down";
    Button[Button["A"] = 4] = "A";
    Button[Button["B"] = 5] = "B";
    Button[Button["Select"] = 6] = "Select";
    Button[Button["Start"] = 7] = "Start";
  })(Button ||= {});
  var DIRECTION_BUTTONS = [0 /* Right */, 1 /* Left */, 2 /* Up */, 3 /* Down */];
  var ACTION_BUTTONS = [4 /* A */, 5 /* B */, 6 /* Select */, 7 /* Start */];

  class Joypad {
    buttons;
    interruptPending;
    selectedBits;
    lastLowerNibble;
    constructor() {
      this.buttons = new Uint8Array(8);
      this.interruptPending = false;
      this.selectedBits = 48;
      this.lastLowerNibble = 15;
    }
    computeLowerNibble(selectedBits = this.selectedBits) {
      const selectDirections = (selectedBits & 16) === 0;
      const selectActions = (selectedBits & 32) === 0;
      let lower = 15;
      if (selectDirections) {
        for (let i = 0;i < 4; i++) {
          if (this.buttons[DIRECTION_BUTTONS[i]]) {
            lower &= ~(1 << i);
          }
        }
      }
      if (selectActions) {
        for (let i = 0;i < 4; i++) {
          if (this.buttons[ACTION_BUTTONS[i]]) {
            lower &= ~(1 << i);
          }
        }
      }
      return lower;
    }
    updateInterruptFromLowerTransition(nextLowerNibble) {
      const fallingEdgeBits = this.lastLowerNibble & (~nextLowerNibble & 15);
      if (fallingEdgeBits !== 0) {
        this.interruptPending = true;
      }
      this.lastLowerNibble = nextLowerNibble & 15;
    }
    writeSelect(value) {
      this.selectedBits = value & 48;
      const nextLowerNibble = this.computeLowerNibble();
      this.updateInterruptFromLowerTransition(nextLowerNibble);
    }
    pressButton(button) {
      if (!this.buttons[button]) {
        this.buttons[button] = 1;
        const nextLowerNibble = this.computeLowerNibble();
        this.updateInterruptFromLowerTransition(nextLowerNibble);
      }
    }
    releaseButton(button) {
      if (!this.buttons[button])
        return;
      this.buttons[button] = 0;
      this.lastLowerNibble = this.computeLowerNibble();
    }
    read(selectedBits) {
      const latchedSelection = selectedBits & 48;
      if (latchedSelection !== this.selectedBits) {
        this.selectedBits = latchedSelection;
        this.lastLowerNibble = this.computeLowerNibble();
      }
      const lower = this.computeLowerNibble();
      const upper = 192 | this.selectedBits;
      return upper | lower;
    }
    isInterruptRequested() {
      const pending = this.interruptPending;
      this.interruptPending = false;
      return pending;
    }
    reset() {
      this.buttons.fill(0);
      this.interruptPending = false;
      this.selectedBits = 48;
      this.lastLowerNibble = 15;
    }
    serialize() {
      const data = new Uint8Array(11);
      data.set(this.buttons, 0);
      data[8] = this.interruptPending ? 1 : 0;
      data[9] = this.selectedBits & 48;
      data[10] = this.lastLowerNibble & 15;
      return data;
    }
    static deserialize(data) {
      if (data.length < 9) {
        throw new Error(`Joypad state buffer too short: expected 9 bytes, got ${data.length}`);
      }
      const joypad = new Joypad;
      joypad.buttons.set(data.subarray(0, 8));
      joypad.interruptPending = data[8] === 1;
      if (data.length >= 11) {
        joypad.selectedBits = data[9] & 48;
        joypad.lastLowerNibble = data[10] & 15;
      } else {
        joypad.selectedBits = 48;
        joypad.lastLowerNibble = joypad.computeLowerNibble();
      }
      return joypad;
    }
  }

  // gboy.ts/src/cartridge.ts
  class Cartridge {
    rom;
    ram;
    mbcType;
    romBankCount;
    ramSize;
    ramEnabled = false;
    romBank = 1;
    ramBank = 0;
    bankingMode = 0;
    romBankLow = 1;
    romBankHigh = 0;
    constructor(rom, mbcType, romBankCount, ramSize) {
      this.rom = rom;
      this.mbcType = mbcType;
      this.romBankCount = romBankCount;
      this.ramSize = ramSize;
      this.ram = new Uint8Array(ramSize);
    }
    static fromROM(data) {
      const typeCode = data[327] ?? 0;
      let mbcType;
      if (typeCode === 0)
        mbcType = "ROM_ONLY";
      else if (typeCode >= 1 && typeCode <= 3)
        mbcType = "MBC1";
      else if (typeCode >= 15 && typeCode <= 19)
        mbcType = "MBC3";
      else if (typeCode >= 25 && typeCode <= 30)
        mbcType = "MBC5";
      else
        mbcType = "ROM_ONLY";
      const romSizeCode = data[328] ?? 0;
      const romBankCount = 2 << romSizeCode;
      const ramSizeCode = data[329] ?? 0;
      let ramSize = 0;
      switch (ramSizeCode) {
        case 0:
          ramSize = 0;
          break;
        case 1:
          ramSize = 2048;
          break;
        case 2:
          ramSize = 8192;
          break;
        case 3:
          ramSize = 32768;
          break;
        case 4:
          ramSize = 131072;
          break;
        case 5:
          ramSize = 65536;
          break;
      }
      return new Cartridge(new Uint8Array(data), mbcType, romBankCount, ramSize);
    }
    getTitle() {
      const bytes = [];
      for (let i = 308;i <= 323; i++) {
        const b = this.rom[i];
        if (b === 0)
          break;
        bytes.push(b);
      }
      return String.fromCharCode(...bytes);
    }
    getMBCType() {
      return this.mbcType;
    }
    readByte(address) {
      if (address <= 16383) {
        if (this.mbcType === "MBC1" && this.bankingMode === 1) {
          const bank = (this.romBankHigh << 5) % this.romBankCount & 255;
          const offset = bank * 16384 + address;
          return this.rom[offset % this.rom.length] ?? 255;
        }
        return this.rom[address] ?? 255;
      }
      if (address <= 32767) {
        const bank = this.getEffectiveRomBank();
        const offset = bank * 16384 + (address - 16384);
        return this.rom[offset % this.rom.length] ?? 255;
      }
      if (address >= 40960 && address <= 49151) {
        if (!this.ramEnabled || this.ramSize === 0)
          return 255;
        if (this.isRtcSelected())
          return 255;
        const bank = this.getEffectiveRamBank();
        const offset = bank * 8192 + (address - 40960);
        return this.ram[offset % this.ramSize] ?? 255;
      }
      return 255;
    }
    writeByte(address, value) {
      value &= 255;
      if (this.mbcType === "ROM_ONLY") {
        return;
      }
      if (address <= 8191) {
        this.ramEnabled = (value & 15) === 10;
        return;
      }
      if (address <= 12287) {
        if (this.mbcType === "MBC1") {
          this.romBankLow = value & 31;
          if (this.romBankLow === 0)
            this.romBankLow = 1;
          this.updateRomBank();
        } else if (this.mbcType === "MBC3") {
          this.romBank = value & 127;
          if (this.romBank === 0)
            this.romBank = 1;
        } else if (this.mbcType === "MBC5") {
          this.romBankLow = value;
          this.romBank = this.romBankHigh << 8 | this.romBankLow;
        }
        return;
      }
      if (address <= 16383) {
        if (this.mbcType === "MBC1") {
          this.romBankLow = value & 31;
          if (this.romBankLow === 0)
            this.romBankLow = 1;
          this.updateRomBank();
        } else if (this.mbcType === "MBC3") {
          this.romBank = value & 127;
          if (this.romBank === 0)
            this.romBank = 1;
        } else if (this.mbcType === "MBC5") {
          this.romBankHigh = value & 1;
          this.romBank = this.romBankHigh << 8 | this.romBankLow;
        }
        return;
      }
      if (address <= 24575) {
        if (this.mbcType === "MBC1") {
          this.romBankHigh = value & 3;
          this.updateRomBank();
        } else if (this.mbcType === "MBC3") {
          this.ramBank = value & 15;
        } else if (this.mbcType === "MBC5") {
          this.ramBank = value & 15;
        }
        return;
      }
      if (address <= 32767) {
        if (this.mbcType === "MBC1") {
          this.bankingMode = value & 1;
        }
        return;
      }
      if (address >= 40960 && address <= 49151) {
        if (!this.ramEnabled || this.ramSize === 0)
          return;
        if (this.isRtcSelected())
          return;
        const bank = this.getEffectiveRamBank();
        const offset = bank * 8192 + (address - 40960);
        if (offset < this.ramSize) {
          this.ram[offset] = value;
        }
        return;
      }
    }
    updateRomBank() {
      if (this.bankingMode === 0) {
        this.romBank = this.romBankHigh << 5 | this.romBankLow;
      } else {
        this.romBank = this.romBankLow;
      }
    }
    getEffectiveRomBank() {
      if (this.mbcType === "ROM_ONLY")
        return 1;
      let bank = this.romBank;
      if (this.mbcType === "MBC1" && this.bankingMode === 0) {
        bank = this.romBankHigh << 5 | this.romBankLow;
      } else if (this.mbcType === "MBC1") {
        bank = this.romBankLow;
      }
      return bank % this.romBankCount;
    }
    getEffectiveRamBank() {
      if (this.mbcType === "MBC1") {
        return this.bankingMode === 1 ? this.romBankHigh : 0;
      }
      return this.ramBank;
    }
    isRtcSelected() {
      return this.mbcType === "MBC3" && this.ramBank >= 8 && this.ramBank <= 12;
    }
    serialize() {
      const data = new Uint8Array(8 + this.ram.length);
      data[0] = this.ramEnabled ? 1 : 0;
      data[1] = this.romBank & 255;
      data[2] = this.ramBank;
      data[3] = this.bankingMode;
      data[4] = this.romBankLow;
      data[5] = this.romBankHigh;
      data[6] = this.romBank >> 8 & 255;
      data.set(this.ram, 8);
      return data;
    }
    static deserialize(data, rom) {
      if (data.length < 8) {
        throw new Error(`Cartridge state buffer too short: expected at least 8 bytes, got ${data.length}`);
      }
      const cart = Cartridge.fromROM(rom);
      cart.ramEnabled = data[0] === 1;
      cart.romBank = data[1] | (data[6] & 1) << 8;
      cart.ramBank = data[2];
      cart.bankingMode = data[3];
      cart.romBankLow = data[4];
      cart.romBankHigh = data[5];
      if (cart.mbcType === "MBC1") {
        cart.romBankLow &= 31;
        if (cart.romBankLow === 0)
          cart.romBankLow = 1;
        cart.romBankHigh &= 3;
        cart.bankingMode &= 1;
        cart.updateRomBank();
      } else if (cart.mbcType === "MBC3") {
        cart.romBank &= 127;
        if (cart.romBank === 0)
          cart.romBank = 1;
        cart.ramBank &= 15;
      } else if (cart.mbcType === "MBC5") {
        cart.romBankLow &= 255;
        cart.romBankHigh &= 1;
        cart.romBank = cart.romBankHigh << 8 | cart.romBankLow;
        cart.ramBank &= 15;
      }
      cart.ram.set(data.subarray(8, 8 + cart.ramSize));
      return cart;
    }
  }

  // gboy.ts/src/apu.ts
  var APU_REGISTER_START = 65296;
  var APU_REGISTER_END = 65343;
  var APU_REGISTER_COUNT = APU_REGISTER_END - APU_REGISTER_START + 1;
  var NR10 = 65296;
  var NR11 = 65297;
  var NR12 = 65298;
  var NR13 = 65299;
  var NR14 = 65300;
  var NR21 = 65302;
  var NR22 = 65303;
  var NR23 = 65304;
  var NR24 = 65305;
  var NR30 = 65306;
  var NR31 = 65307;
  var NR32 = 65308;
  var NR33 = 65309;
  var NR34 = 65310;
  var NR41 = 65312;
  var NR42 = 65313;
  var NR43 = 65314;
  var NR44 = 65315;
  var NR50 = 65316;
  var NR51 = 65317;
  var NR52 = 65318;
  var WAVE_RAM_START = 65328;
  var WAVE_RAM_END = 65343;
  var FRAME_SEQUENCER_PERIOD_T_CYCLES = 512;
  var CPU_CLOCK_HZ = 4194304;
  var DEFAULT_MAX_BUFFERED_FRAMES = 48000 * 4;
  var DUTY_PATTERNS = [
    [0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0]
  ];
  var NOISE_DIVISORS = [8, 16, 32, 48, 64, 80, 96, 112];
  var APU_SERIALIZE_VERSION = 1;
  var APU_STATE_SIZE = 160;
  var DEFAULT_APU_SAMPLE_RATE = 48000;
  function clampSample(value) {
    if (value > 1)
      return 1;
    if (value < -1)
      return -1;
    return value;
  }
  function toRegisterIndex(address) {
    return address - APU_REGISTER_START;
  }

  class APU {
    registers = new Uint8Array(APU_REGISTER_COUNT);
    powerEnabled = true;
    outputEnabled = false;
    frameSequencerStep = 0;
    frameSequencerClock = 0;
    sampleRate;
    cyclesPerSample;
    sampleClock = 0;
    maxBufferedFrames;
    sampleRing;
    queuedFrames = 0;
    queueReadFrame = 0;
    queueWriteFrame = 0;
    ch1 = {
      enabled: false,
      dacEnabled: false,
      lengthCounter: 0,
      lengthEnabled: false,
      dutyStep: 0,
      timer: 0,
      frequency: 0,
      envelopeVolume: 0,
      envelopePeriod: 0,
      envelopeIncrease: false,
      envelopeTimer: 0,
      sweepPeriod: 0,
      sweepNegate: false,
      sweepShift: 0,
      sweepTimer: 0,
      sweepEnabled: false,
      shadowFrequency: 0
    };
    ch2 = {
      enabled: false,
      dacEnabled: false,
      lengthCounter: 0,
      lengthEnabled: false,
      dutyStep: 0,
      timer: 0,
      frequency: 0,
      envelopeVolume: 0,
      envelopePeriod: 0,
      envelopeIncrease: false,
      envelopeTimer: 0
    };
    ch3 = {
      enabled: false,
      dacEnabled: false,
      lengthCounter: 0,
      lengthEnabled: false,
      timer: 0,
      frequency: 0,
      position: 0
    };
    ch4 = {
      enabled: false,
      dacEnabled: false,
      lengthCounter: 0,
      lengthEnabled: false,
      timer: 0,
      lfsr: 32767,
      envelopeVolume: 0,
      envelopePeriod: 0,
      envelopeIncrease: false,
      envelopeTimer: 0
    };
    constructor(sampleRate = DEFAULT_APU_SAMPLE_RATE, maxBufferedFrames = DEFAULT_MAX_BUFFERED_FRAMES) {
      this.sampleRate = Math.max(8000, Math.floor(sampleRate));
      this.cyclesPerSample = CPU_CLOCK_HZ / this.sampleRate;
      this.maxBufferedFrames = Math.max(1024, Math.floor(maxBufferedFrames));
      this.sampleRing = new Float32Array(this.maxBufferedFrames * 2);
      this.reset();
    }
    getSampleRate() {
      return this.sampleRate;
    }
    setOutputEnabled(enabled) {
      this.outputEnabled = enabled;
      if (!enabled) {
        this.clearSamples();
      }
    }
    getOutputEnabled() {
      return this.outputEnabled;
    }
    reset() {
      this.registers.fill(0);
      this.powerEnabled = true;
      this.outputEnabled = false;
      this.frameSequencerStep = 0;
      this.frameSequencerClock = 0;
      this.sampleClock = 0;
      this.resetChannel1();
      this.resetChannel2();
      this.resetChannel3();
      this.resetChannel4();
      this.clearSamples();
    }
    resetChannel1() {
      this.ch1.enabled = false;
      this.ch1.dacEnabled = false;
      this.ch1.lengthCounter = 0;
      this.ch1.lengthEnabled = false;
      this.ch1.dutyStep = 0;
      this.ch1.timer = 0;
      this.ch1.frequency = 0;
      this.ch1.envelopeVolume = 0;
      this.ch1.envelopePeriod = 0;
      this.ch1.envelopeIncrease = false;
      this.ch1.envelopeTimer = 0;
      this.ch1.sweepPeriod = 0;
      this.ch1.sweepNegate = false;
      this.ch1.sweepShift = 0;
      this.ch1.sweepTimer = 0;
      this.ch1.sweepEnabled = false;
      this.ch1.shadowFrequency = 0;
    }
    resetChannel2() {
      this.ch2.enabled = false;
      this.ch2.dacEnabled = false;
      this.ch2.lengthCounter = 0;
      this.ch2.lengthEnabled = false;
      this.ch2.dutyStep = 0;
      this.ch2.timer = 0;
      this.ch2.frequency = 0;
      this.ch2.envelopeVolume = 0;
      this.ch2.envelopePeriod = 0;
      this.ch2.envelopeIncrease = false;
      this.ch2.envelopeTimer = 0;
    }
    resetChannel3() {
      this.ch3.enabled = false;
      this.ch3.dacEnabled = false;
      this.ch3.lengthCounter = 0;
      this.ch3.lengthEnabled = false;
      this.ch3.timer = 0;
      this.ch3.frequency = 0;
      this.ch3.position = 0;
    }
    resetChannel4() {
      this.ch4.enabled = false;
      this.ch4.dacEnabled = false;
      this.ch4.lengthCounter = 0;
      this.ch4.lengthEnabled = false;
      this.ch4.timer = 0;
      this.ch4.lfsr = 32767;
      this.ch4.envelopeVolume = 0;
      this.ch4.envelopePeriod = 0;
      this.ch4.envelopeIncrease = false;
      this.ch4.envelopeTimer = 0;
    }
    clearSamples() {
      this.queuedFrames = 0;
      this.queueReadFrame = 0;
      this.queueWriteFrame = 0;
    }
    tick(tCycles) {
      const cycles = Math.max(0, Math.floor(tCycles));
      if (cycles === 0)
        return;
      if (this.powerEnabled) {
        this.advanceFrameSequencer(cycles);
        this.advanceChannelWaveforms(cycles);
      }
      if (!this.outputEnabled) {
        return;
      }
      if (!this.powerEnabled) {
        this.sampleClock = 0;
        return;
      }
      this.sampleClock += cycles;
      while (this.sampleClock >= this.cyclesPerSample) {
        this.sampleClock -= this.cyclesPerSample;
        const [left, right] = this.mixSample();
        this.pushSample(left, right);
      }
    }
    consumeSamples(maxFrames = this.queuedFrames) {
      const requestedFrames = Math.max(0, Math.floor(maxFrames));
      const frames = Math.min(requestedFrames, this.queuedFrames);
      if (frames === 0) {
        return new Float32Array(0);
      }
      const out = new Float32Array(frames * 2);
      for (let i = 0;i < frames; i++) {
        const srcBase = this.queueReadFrame * 2;
        const dstBase = i * 2;
        out[dstBase] = this.sampleRing[srcBase];
        out[dstBase + 1] = this.sampleRing[srcBase + 1];
        this.queueReadFrame = (this.queueReadFrame + 1) % this.maxBufferedFrames;
      }
      this.queuedFrames -= frames;
      return out;
    }
    getQueuedSampleFrames() {
      return this.queuedFrames;
    }
    readRegister(address) {
      address &= 65535;
      if (address < APU_REGISTER_START || address > APU_REGISTER_END) {
        return 255;
      }
      if (address >= WAVE_RAM_START && address <= WAVE_RAM_END) {
        return this.registers[toRegisterIndex(address)];
      }
      switch (address) {
        case NR10:
          return this.registers[toRegisterIndex(address)] | 128;
        case NR11:
          return this.registers[toRegisterIndex(address)] | 63;
        case NR12:
          return this.registers[toRegisterIndex(address)];
        case NR13:
          return 255;
        case NR14:
          return this.registers[toRegisterIndex(address)] | 191;
        case NR21:
          return this.registers[toRegisterIndex(address)] | 63;
        case NR22:
          return this.registers[toRegisterIndex(address)];
        case NR23:
          return 255;
        case NR24:
          return this.registers[toRegisterIndex(address)] | 191;
        case NR30:
          return this.registers[toRegisterIndex(address)] | 127;
        case NR31:
          return 255;
        case NR32:
          return this.registers[toRegisterIndex(address)] | 159;
        case NR33:
          return 255;
        case NR34:
          return this.registers[toRegisterIndex(address)] | 191;
        case NR41:
          return 255;
        case NR42:
          return this.registers[toRegisterIndex(address)];
        case NR43:
          return this.registers[toRegisterIndex(address)];
        case NR44:
          return this.registers[toRegisterIndex(address)] | 191;
        case NR50:
        case NR51:
          return this.registers[toRegisterIndex(address)];
        case NR52: {
          const status = (this.ch1.enabled ? 1 : 0) | (this.ch2.enabled ? 2 : 0) | (this.ch3.enabled ? 4 : 0) | (this.ch4.enabled ? 8 : 0);
          return (this.powerEnabled ? 128 : 0) | 112 | status;
        }
        default:
          return 255;
      }
    }
    writeRegister(address, value) {
      address &= 65535;
      value &= 255;
      if (address < APU_REGISTER_START || address > APU_REGISTER_END) {
        return;
      }
      if (address === NR52) {
        this.writeNR52(value);
        return;
      }
      if (!this.powerEnabled && (address < WAVE_RAM_START || address > WAVE_RAM_END)) {
        return;
      }
      if (address >= WAVE_RAM_START && address <= WAVE_RAM_END) {
        this.registers[toRegisterIndex(address)] = value;
        return;
      }
      this.registers[toRegisterIndex(address)] = value;
      switch (address) {
        case NR10:
          this.ch1.sweepPeriod = value >> 4 & 7;
          this.ch1.sweepNegate = (value & 8) !== 0;
          this.ch1.sweepShift = value & 7;
          break;
        case NR11:
          this.ch1.lengthCounter = 64 - (value & 63);
          break;
        case NR12:
          this.ch1.dacEnabled = (value & 248) !== 0;
          this.ch1.envelopePeriod = value & 7;
          this.ch1.envelopeIncrease = (value & 8) !== 0;
          if (!this.ch1.dacEnabled) {
            this.ch1.enabled = false;
          }
          break;
        case NR13:
          this.ch1.frequency = (this.registers[toRegisterIndex(NR14)] & 7) << 8 | value;
          break;
        case NR14:
          this.ch1.lengthEnabled = (value & 64) !== 0;
          this.ch1.frequency = (value & 7) << 8 | this.registers[toRegisterIndex(NR13)];
          if ((value & 128) !== 0) {
            this.triggerChannel1();
          }
          break;
        case NR21:
          this.ch2.lengthCounter = 64 - (value & 63);
          break;
        case NR22:
          this.ch2.dacEnabled = (value & 248) !== 0;
          this.ch2.envelopePeriod = value & 7;
          this.ch2.envelopeIncrease = (value & 8) !== 0;
          if (!this.ch2.dacEnabled) {
            this.ch2.enabled = false;
          }
          break;
        case NR23:
          this.ch2.frequency = (this.registers[toRegisterIndex(NR24)] & 7) << 8 | value;
          break;
        case NR24:
          this.ch2.lengthEnabled = (value & 64) !== 0;
          this.ch2.frequency = (value & 7) << 8 | this.registers[toRegisterIndex(NR23)];
          if ((value & 128) !== 0) {
            this.triggerChannel2();
          }
          break;
        case NR30:
          this.ch3.dacEnabled = (value & 128) !== 0;
          if (!this.ch3.dacEnabled) {
            this.ch3.enabled = false;
          }
          break;
        case NR31:
          this.ch3.lengthCounter = 256 - value;
          break;
        case NR32:
          break;
        case NR33:
          this.ch3.frequency = (this.registers[toRegisterIndex(NR34)] & 7) << 8 | value;
          break;
        case NR34:
          this.ch3.lengthEnabled = (value & 64) !== 0;
          this.ch3.frequency = (value & 7) << 8 | this.registers[toRegisterIndex(NR33)];
          if ((value & 128) !== 0) {
            this.triggerChannel3();
          }
          break;
        case NR41:
          this.ch4.lengthCounter = 64 - (value & 63);
          break;
        case NR42:
          this.ch4.dacEnabled = (value & 248) !== 0;
          this.ch4.envelopePeriod = value & 7;
          this.ch4.envelopeIncrease = (value & 8) !== 0;
          if (!this.ch4.dacEnabled) {
            this.ch4.enabled = false;
          }
          break;
        case NR43:
          break;
        case NR44:
          this.ch4.lengthEnabled = (value & 64) !== 0;
          if ((value & 128) !== 0) {
            this.triggerChannel4();
          }
          break;
        case NR50:
        case NR51:
          break;
      }
    }
    writeNR52(value) {
      const nextPower = (value & 128) !== 0;
      if (this.powerEnabled && !nextPower) {
        this.powerEnabled = false;
        this.resetChannel1();
        this.resetChannel2();
        this.resetChannel3();
        this.resetChannel4();
        this.frameSequencerStep = 0;
        this.frameSequencerClock = 0;
        this.sampleClock = 0;
        for (let address = NR10;address <= NR51; address++) {
          this.registers[toRegisterIndex(address)] = 0;
        }
        this.clearSamples();
        this.registers[toRegisterIndex(NR52)] = 0;
        return;
      }
      if (!this.powerEnabled && nextPower) {
        this.powerEnabled = true;
        this.frameSequencerStep = 0;
        this.frameSequencerClock = 0;
        this.sampleClock = 0;
        this.registers[toRegisterIndex(NR52)] = 128;
        return;
      }
      this.registers[toRegisterIndex(NR52)] = nextPower ? 128 : 0;
    }
    triggerChannel1() {
      if (this.ch1.lengthCounter === 0) {
        this.ch1.lengthCounter = 64;
      }
      this.ch1.timer = this.squareTimerPeriod(this.ch1.frequency);
      this.ch1.dutyStep = 0;
      this.ch1.envelopeVolume = this.registers[toRegisterIndex(NR12)] >> 4 & 15;
      this.ch1.envelopePeriod = this.registers[toRegisterIndex(NR12)] & 7;
      this.ch1.envelopeIncrease = (this.registers[toRegisterIndex(NR12)] & 8) !== 0;
      this.ch1.envelopeTimer = this.ch1.envelopePeriod === 0 ? 8 : this.ch1.envelopePeriod;
      this.ch1.sweepPeriod = this.registers[toRegisterIndex(NR10)] >> 4 & 7;
      this.ch1.sweepNegate = (this.registers[toRegisterIndex(NR10)] & 8) !== 0;
      this.ch1.sweepShift = this.registers[toRegisterIndex(NR10)] & 7;
      this.ch1.sweepTimer = this.ch1.sweepPeriod === 0 ? 8 : this.ch1.sweepPeriod;
      this.ch1.shadowFrequency = this.ch1.frequency;
      this.ch1.sweepEnabled = this.ch1.sweepPeriod !== 0 || this.ch1.sweepShift !== 0;
      this.ch1.enabled = this.ch1.dacEnabled;
      if (this.ch1.sweepShift !== 0) {
        const overflowCheck = this.calculateSweepFrequency();
        if (overflowCheck > 2047) {
          this.ch1.enabled = false;
        }
      }
    }
    triggerChannel2() {
      if (this.ch2.lengthCounter === 0) {
        this.ch2.lengthCounter = 64;
      }
      this.ch2.timer = this.squareTimerPeriod(this.ch2.frequency);
      this.ch2.dutyStep = 0;
      this.ch2.envelopeVolume = this.registers[toRegisterIndex(NR22)] >> 4 & 15;
      this.ch2.envelopePeriod = this.registers[toRegisterIndex(NR22)] & 7;
      this.ch2.envelopeIncrease = (this.registers[toRegisterIndex(NR22)] & 8) !== 0;
      this.ch2.envelopeTimer = this.ch2.envelopePeriod === 0 ? 8 : this.ch2.envelopePeriod;
      this.ch2.enabled = this.ch2.dacEnabled;
    }
    triggerChannel3() {
      if (this.ch3.lengthCounter === 0) {
        this.ch3.lengthCounter = 256;
      }
      this.ch3.timer = this.waveTimerPeriod(this.ch3.frequency);
      this.ch3.position = 0;
      this.ch3.enabled = this.ch3.dacEnabled;
    }
    triggerChannel4() {
      if (this.ch4.lengthCounter === 0) {
        this.ch4.lengthCounter = 64;
      }
      this.ch4.timer = this.noiseTimerPeriod();
      this.ch4.lfsr = 32767;
      this.ch4.envelopeVolume = this.registers[toRegisterIndex(NR42)] >> 4 & 15;
      this.ch4.envelopePeriod = this.registers[toRegisterIndex(NR42)] & 7;
      this.ch4.envelopeIncrease = (this.registers[toRegisterIndex(NR42)] & 8) !== 0;
      this.ch4.envelopeTimer = this.ch4.envelopePeriod === 0 ? 8 : this.ch4.envelopePeriod;
      this.ch4.enabled = this.ch4.dacEnabled;
    }
    advanceFrameSequencer(cycles) {
      this.frameSequencerClock += cycles;
      while (this.frameSequencerClock >= FRAME_SEQUENCER_PERIOD_T_CYCLES) {
        this.frameSequencerClock -= FRAME_SEQUENCER_PERIOD_T_CYCLES;
        if ((this.frameSequencerStep & 1) === 0) {
          this.clockLengthCounters();
        }
        if (this.frameSequencerStep === 2 || this.frameSequencerStep === 6) {
          this.clockSweep();
        }
        if (this.frameSequencerStep === 7) {
          this.clockEnvelopes();
        }
        this.frameSequencerStep = this.frameSequencerStep + 1 & 7;
      }
    }
    clockLengthCounters() {
      if (this.ch1.lengthEnabled && this.ch1.lengthCounter > 0) {
        this.ch1.lengthCounter--;
        if (this.ch1.lengthCounter === 0) {
          this.ch1.enabled = false;
        }
      }
      if (this.ch2.lengthEnabled && this.ch2.lengthCounter > 0) {
        this.ch2.lengthCounter--;
        if (this.ch2.lengthCounter === 0) {
          this.ch2.enabled = false;
        }
      }
      if (this.ch3.lengthEnabled && this.ch3.lengthCounter > 0) {
        this.ch3.lengthCounter--;
        if (this.ch3.lengthCounter === 0) {
          this.ch3.enabled = false;
        }
      }
      if (this.ch4.lengthEnabled && this.ch4.lengthCounter > 0) {
        this.ch4.lengthCounter--;
        if (this.ch4.lengthCounter === 0) {
          this.ch4.enabled = false;
        }
      }
    }
    clockEnvelopes() {
      this.clockEnvelope(this.ch1);
      this.clockEnvelope(this.ch2);
      this.clockEnvelope(this.ch4);
    }
    clockEnvelope(channel) {
      if (channel.envelopePeriod === 0) {
        return;
      }
      channel.envelopeTimer--;
      if (channel.envelopeTimer > 0) {
        return;
      }
      channel.envelopeTimer = channel.envelopePeriod;
      if (channel.envelopeIncrease) {
        if (channel.envelopeVolume < 15) {
          channel.envelopeVolume++;
        }
        return;
      }
      if (channel.envelopeVolume > 0) {
        channel.envelopeVolume--;
      }
    }
    clockSweep() {
      if (!this.ch1.sweepEnabled) {
        return;
      }
      this.ch1.sweepTimer--;
      if (this.ch1.sweepTimer > 0) {
        return;
      }
      this.ch1.sweepTimer = this.ch1.sweepPeriod === 0 ? 8 : this.ch1.sweepPeriod;
      if (this.ch1.sweepPeriod === 0) {
        return;
      }
      const newFrequency = this.calculateSweepFrequency();
      if (newFrequency > 2047) {
        this.ch1.enabled = false;
        return;
      }
      if (this.ch1.sweepShift > 0) {
        this.ch1.shadowFrequency = newFrequency;
        this.ch1.frequency = newFrequency;
        this.registers[toRegisterIndex(NR13)] = newFrequency & 255;
        this.registers[toRegisterIndex(NR14)] = this.registers[toRegisterIndex(NR14)] & 248 | newFrequency >> 8 & 7;
        const secondOverflowCheck = this.calculateSweepFrequency();
        if (secondOverflowCheck > 2047) {
          this.ch1.enabled = false;
        }
      }
    }
    calculateSweepFrequency() {
      const delta = this.ch1.shadowFrequency >> this.ch1.sweepShift;
      if (this.ch1.sweepNegate) {
        return this.ch1.shadowFrequency - delta;
      }
      return this.ch1.shadowFrequency + delta;
    }
    advanceChannelWaveforms(cycles) {
      this.advanceSquareWave(this.ch1, this.registers[toRegisterIndex(NR11)] >> 6 & 3, cycles);
      this.advanceSquareWave(this.ch2, this.registers[toRegisterIndex(NR21)] >> 6 & 3, cycles);
      this.advanceWaveChannel(cycles);
      this.advanceNoiseChannel(cycles);
    }
    advanceSquareWave(channel, duty, cycles) {
      if (!channel.enabled) {
        return;
      }
      if (channel.timer <= 0) {
        channel.timer = this.squareTimerPeriod(channel.frequency);
      }
      let remaining = cycles;
      while (remaining > 0) {
        if (channel.timer > remaining) {
          channel.timer -= remaining;
          break;
        }
        remaining -= channel.timer;
        channel.timer = this.squareTimerPeriod(channel.frequency);
        channel.dutyStep = channel.dutyStep + 1 & 7;
      }
    }
    advanceWaveChannel(cycles) {
      if (!this.ch3.enabled) {
        return;
      }
      if (this.ch3.timer <= 0) {
        this.ch3.timer = this.waveTimerPeriod(this.ch3.frequency);
      }
      let remaining = cycles;
      while (remaining > 0) {
        if (this.ch3.timer > remaining) {
          this.ch3.timer -= remaining;
          break;
        }
        remaining -= this.ch3.timer;
        this.ch3.timer = this.waveTimerPeriod(this.ch3.frequency);
        this.ch3.position = this.ch3.position + 1 & 31;
      }
    }
    advanceNoiseChannel(cycles) {
      if (!this.ch4.enabled) {
        return;
      }
      if (this.ch4.timer <= 0) {
        this.ch4.timer = this.noiseTimerPeriod();
      }
      let remaining = cycles;
      while (remaining > 0) {
        if (this.ch4.timer > remaining) {
          this.ch4.timer -= remaining;
          break;
        }
        remaining -= this.ch4.timer;
        this.ch4.timer = this.noiseTimerPeriod();
        const xorBit = this.ch4.lfsr & 1 ^ this.ch4.lfsr >> 1 & 1;
        this.ch4.lfsr = this.ch4.lfsr >> 1 | xorBit << 14;
        if ((this.registers[toRegisterIndex(NR43)] & 8) !== 0) {
          this.ch4.lfsr = this.ch4.lfsr & ~(1 << 6) | xorBit << 6;
        }
        this.ch4.lfsr &= 32767;
      }
    }
    squareTimerPeriod(frequency) {
      const freq = Math.max(0, Math.min(2047, frequency));
      const period = (2048 - freq) * 4;
      return period <= 0 ? 4 : period;
    }
    waveTimerPeriod(frequency) {
      const freq = Math.max(0, Math.min(2047, frequency));
      const period = (2048 - freq) * 2;
      return period <= 0 ? 2 : period;
    }
    noiseTimerPeriod() {
      const nr43 = this.registers[toRegisterIndex(NR43)];
      const divisorCode = nr43 & 7;
      const shift = nr43 >> 4 & 15;
      const base = NOISE_DIVISORS[divisorCode];
      const period = base << shift;
      return period <= 0 ? 8 : period;
    }
    mixSample() {
      const ch1 = this.channel1DacOutput();
      const ch2 = this.channel2DacOutput();
      const ch3 = this.channel3DacOutput();
      const ch4 = this.channel4DacOutput();
      const nr51 = this.registers[toRegisterIndex(NR51)];
      let leftMix = 0;
      let rightMix = 0;
      if ((nr51 & 16) !== 0)
        leftMix += ch1;
      if ((nr51 & 32) !== 0)
        leftMix += ch2;
      if ((nr51 & 64) !== 0)
        leftMix += ch3;
      if ((nr51 & 128) !== 0)
        leftMix += ch4;
      if ((nr51 & 1) !== 0)
        rightMix += ch1;
      if ((nr51 & 2) !== 0)
        rightMix += ch2;
      if ((nr51 & 4) !== 0)
        rightMix += ch3;
      if ((nr51 & 8) !== 0)
        rightMix += ch4;
      const nr50 = this.registers[toRegisterIndex(NR50)];
      const leftVolume = (nr50 >> 4 & 7) / 7;
      const rightVolume = (nr50 & 7) / 7;
      const mixedLeft = clampSample(leftMix / 4 * leftVolume * 0.85);
      const mixedRight = clampSample(rightMix / 4 * rightVolume * 0.85);
      return [mixedLeft, mixedRight];
    }
    channel1DacOutput() {
      if (!this.ch1.enabled || !this.ch1.dacEnabled)
        return 0;
      const duty = this.registers[toRegisterIndex(NR11)] >> 6 & 3;
      const waveHigh = DUTY_PATTERNS[duty][this.ch1.dutyStep];
      const raw = waveHigh === 0 ? 0 : this.ch1.envelopeVolume;
      return raw / 7.5 - 1;
    }
    channel2DacOutput() {
      if (!this.ch2.enabled || !this.ch2.dacEnabled)
        return 0;
      const duty = this.registers[toRegisterIndex(NR21)] >> 6 & 3;
      const waveHigh = DUTY_PATTERNS[duty][this.ch2.dutyStep];
      const raw = waveHigh === 0 ? 0 : this.ch2.envelopeVolume;
      return raw / 7.5 - 1;
    }
    channel3DacOutput() {
      if (!this.ch3.enabled || !this.ch3.dacEnabled)
        return 0;
      const waveAddress = toRegisterIndex(WAVE_RAM_START) + (this.ch3.position >> 1);
      const waveByte = this.registers[waveAddress];
      const rawSample = (this.ch3.position & 1) === 0 ? waveByte >> 4 & 15 : waveByte & 15;
      const volumeCode = this.registers[toRegisterIndex(NR32)] >> 5 & 3;
      let shifted = rawSample;
      if (volumeCode === 0)
        shifted = 0;
      else if (volumeCode === 2)
        shifted >>= 1;
      else if (volumeCode === 3)
        shifted >>= 2;
      return shifted / 7.5 - 1;
    }
    channel4DacOutput() {
      if (!this.ch4.enabled || !this.ch4.dacEnabled)
        return 0;
      const waveHigh = ~this.ch4.lfsr & 1;
      const raw = waveHigh === 0 ? 0 : this.ch4.envelopeVolume;
      return raw / 7.5 - 1;
    }
    pushSample(left, right) {
      if (this.queuedFrames >= this.maxBufferedFrames) {
        this.queueReadFrame = (this.queueReadFrame + 1) % this.maxBufferedFrames;
        this.queuedFrames--;
      }
      const dstBase = this.queueWriteFrame * 2;
      this.sampleRing[dstBase] = left;
      this.sampleRing[dstBase + 1] = right;
      this.queueWriteFrame = (this.queueWriteFrame + 1) % this.maxBufferedFrames;
      this.queuedFrames++;
    }
    serialize() {
      const data = new Uint8Array(APU_STATE_SIZE);
      const view = new DataView(data.buffer);
      let offset = 0;
      data[offset++] = APU_SERIALIZE_VERSION;
      data[offset++] = this.powerEnabled ? 1 : 0;
      data[offset++] = this.outputEnabled ? 1 : 0;
      data[offset++] = this.frameSequencerStep & 7;
      view.setUint16(offset, this.frameSequencerClock & 65535, true);
      offset += 2;
      view.setFloat64(offset, this.sampleClock, true);
      offset += 8;
      view.setUint32(offset, this.sampleRate, true);
      offset += 4;
      data.set(this.registers, offset);
      offset += APU_REGISTER_COUNT;
      offset = this.serializeSquare1(view, data, offset);
      offset = this.serializeSquare2(view, data, offset);
      offset = this.serializeWave(view, data, offset);
      offset = this.serializeNoise(view, data, offset);
      return data;
    }
    serializeSquare1(view, data, startOffset) {
      let offset = startOffset;
      data[offset++] = this.ch1.enabled ? 1 : 0;
      data[offset++] = this.ch1.dacEnabled ? 1 : 0;
      view.setUint16(offset, this.ch1.lengthCounter & 65535, true);
      offset += 2;
      data[offset++] = this.ch1.lengthEnabled ? 1 : 0;
      data[offset++] = this.ch1.dutyStep & 7;
      view.setUint16(offset, this.ch1.timer & 65535, true);
      offset += 2;
      view.setUint16(offset, this.ch1.frequency & 2047, true);
      offset += 2;
      data[offset++] = this.ch1.envelopeVolume & 15;
      data[offset++] = this.ch1.envelopePeriod & 7;
      data[offset++] = this.ch1.envelopeIncrease ? 1 : 0;
      data[offset++] = this.ch1.envelopeTimer & 255;
      data[offset++] = this.ch1.sweepPeriod & 7;
      data[offset++] = this.ch1.sweepNegate ? 1 : 0;
      data[offset++] = this.ch1.sweepShift & 7;
      data[offset++] = this.ch1.sweepTimer & 255;
      data[offset++] = this.ch1.sweepEnabled ? 1 : 0;
      view.setUint16(offset, this.ch1.shadowFrequency & 2047, true);
      offset += 2;
      return offset;
    }
    serializeSquare2(view, data, startOffset) {
      let offset = startOffset;
      data[offset++] = this.ch2.enabled ? 1 : 0;
      data[offset++] = this.ch2.dacEnabled ? 1 : 0;
      view.setUint16(offset, this.ch2.lengthCounter & 65535, true);
      offset += 2;
      data[offset++] = this.ch2.lengthEnabled ? 1 : 0;
      data[offset++] = this.ch2.dutyStep & 7;
      view.setUint16(offset, this.ch2.timer & 65535, true);
      offset += 2;
      view.setUint16(offset, this.ch2.frequency & 2047, true);
      offset += 2;
      data[offset++] = this.ch2.envelopeVolume & 15;
      data[offset++] = this.ch2.envelopePeriod & 7;
      data[offset++] = this.ch2.envelopeIncrease ? 1 : 0;
      data[offset++] = this.ch2.envelopeTimer & 255;
      return offset;
    }
    serializeWave(view, data, startOffset) {
      let offset = startOffset;
      data[offset++] = this.ch3.enabled ? 1 : 0;
      data[offset++] = this.ch3.dacEnabled ? 1 : 0;
      view.setUint16(offset, this.ch3.lengthCounter & 65535, true);
      offset += 2;
      data[offset++] = this.ch3.lengthEnabled ? 1 : 0;
      view.setUint16(offset, this.ch3.timer & 65535, true);
      offset += 2;
      view.setUint16(offset, this.ch3.frequency & 2047, true);
      offset += 2;
      data[offset++] = this.ch3.position & 31;
      return offset;
    }
    serializeNoise(view, data, startOffset) {
      let offset = startOffset;
      data[offset++] = this.ch4.enabled ? 1 : 0;
      data[offset++] = this.ch4.dacEnabled ? 1 : 0;
      view.setUint16(offset, this.ch4.lengthCounter & 65535, true);
      offset += 2;
      data[offset++] = this.ch4.lengthEnabled ? 1 : 0;
      view.setUint16(offset, this.ch4.timer & 65535, true);
      offset += 2;
      view.setUint16(offset, this.ch4.lfsr & 32767, true);
      offset += 2;
      data[offset++] = this.ch4.envelopeVolume & 15;
      data[offset++] = this.ch4.envelopePeriod & 7;
      data[offset++] = this.ch4.envelopeIncrease ? 1 : 0;
      data[offset++] = this.ch4.envelopeTimer & 255;
      return offset;
    }
    static deserialize(data) {
      if (data.length < APU_STATE_SIZE) {
        throw new Error(`APU state buffer too short: expected ${APU_STATE_SIZE} bytes, got ${data.length}`);
      }
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      let offset = 0;
      const version = data[offset++];
      if (version !== APU_SERIALIZE_VERSION) {
        throw new Error(`Unsupported APU state version: ${version}`);
      }
      const powerEnabled = data[offset++] === 1;
      const outputEnabled = data[offset++] === 1;
      const frameSequencerStep = data[offset++] & 7;
      const frameSequencerClock = view.getUint16(offset, true);
      offset += 2;
      const sampleClock = view.getFloat64(offset, true);
      offset += 8;
      const sampleRate = view.getUint32(offset, true);
      offset += 4;
      const apu = new APU(sampleRate);
      apu.registers.set(data.subarray(offset, offset + APU_REGISTER_COUNT));
      offset += APU_REGISTER_COUNT;
      offset = apu.deserializeSquare1(view, data, offset);
      offset = apu.deserializeSquare2(view, data, offset);
      offset = apu.deserializeWave(view, data, offset);
      offset = apu.deserializeNoise(view, data, offset);
      apu.powerEnabled = powerEnabled;
      apu.outputEnabled = outputEnabled;
      apu.frameSequencerStep = frameSequencerStep;
      apu.frameSequencerClock = frameSequencerClock;
      apu.sampleClock = sampleClock;
      apu.clearSamples();
      return apu;
    }
    deserializeSquare1(view, data, startOffset) {
      let offset = startOffset;
      this.ch1.enabled = data[offset++] === 1;
      this.ch1.dacEnabled = data[offset++] === 1;
      this.ch1.lengthCounter = view.getUint16(offset, true);
      offset += 2;
      this.ch1.lengthEnabled = data[offset++] === 1;
      this.ch1.dutyStep = data[offset++] & 7;
      this.ch1.timer = view.getUint16(offset, true);
      offset += 2;
      this.ch1.frequency = view.getUint16(offset, true) & 2047;
      offset += 2;
      this.ch1.envelopeVolume = data[offset++] & 15;
      this.ch1.envelopePeriod = data[offset++] & 7;
      this.ch1.envelopeIncrease = data[offset++] === 1;
      this.ch1.envelopeTimer = data[offset++] & 255;
      this.ch1.sweepPeriod = data[offset++] & 7;
      this.ch1.sweepNegate = data[offset++] === 1;
      this.ch1.sweepShift = data[offset++] & 7;
      this.ch1.sweepTimer = data[offset++] & 255;
      this.ch1.sweepEnabled = data[offset++] === 1;
      this.ch1.shadowFrequency = view.getUint16(offset, true) & 2047;
      offset += 2;
      return offset;
    }
    deserializeSquare2(view, data, startOffset) {
      let offset = startOffset;
      this.ch2.enabled = data[offset++] === 1;
      this.ch2.dacEnabled = data[offset++] === 1;
      this.ch2.lengthCounter = view.getUint16(offset, true);
      offset += 2;
      this.ch2.lengthEnabled = data[offset++] === 1;
      this.ch2.dutyStep = data[offset++] & 7;
      this.ch2.timer = view.getUint16(offset, true);
      offset += 2;
      this.ch2.frequency = view.getUint16(offset, true) & 2047;
      offset += 2;
      this.ch2.envelopeVolume = data[offset++] & 15;
      this.ch2.envelopePeriod = data[offset++] & 7;
      this.ch2.envelopeIncrease = data[offset++] === 1;
      this.ch2.envelopeTimer = data[offset++] & 255;
      return offset;
    }
    deserializeWave(view, data, startOffset) {
      let offset = startOffset;
      this.ch3.enabled = data[offset++] === 1;
      this.ch3.dacEnabled = data[offset++] === 1;
      this.ch3.lengthCounter = view.getUint16(offset, true);
      offset += 2;
      this.ch3.lengthEnabled = data[offset++] === 1;
      this.ch3.timer = view.getUint16(offset, true);
      offset += 2;
      this.ch3.frequency = view.getUint16(offset, true) & 2047;
      offset += 2;
      this.ch3.position = data[offset++] & 31;
      return offset;
    }
    deserializeNoise(view, data, startOffset) {
      let offset = startOffset;
      this.ch4.enabled = data[offset++] === 1;
      this.ch4.dacEnabled = data[offset++] === 1;
      this.ch4.lengthCounter = view.getUint16(offset, true);
      offset += 2;
      this.ch4.lengthEnabled = data[offset++] === 1;
      this.ch4.timer = view.getUint16(offset, true);
      offset += 2;
      this.ch4.lfsr = view.getUint16(offset, true) & 32767;
      offset += 2;
      this.ch4.envelopeVolume = data[offset++] & 15;
      this.ch4.envelopePeriod = data[offset++] & 7;
      this.ch4.envelopeIncrease = data[offset++] === 1;
      this.ch4.envelopeTimer = data[offset++] & 255;
      return offset;
    }
  }

  // gboy.ts/src/emulator.ts
  var CYCLES_PER_FRAME = 70224;

  class Emulator {
    cpu;
    mmu;
    ppu;
    timer;
    joypad;
    cartridge;
    apu;
    romData;
    cycleDebt = 0;
    constructor(romData) {
      this.romData = romData;
      this.cartridge = Cartridge.fromROM(romData);
      this.mmu = new MMU;
      this.timer = new Timer;
      this.joypad = new Joypad;
      this.ppu = new PPU(this.mmu);
      this.apu = new APU;
      this.mmu.cartridge = this.cartridge;
      this.mmu.timer = this.timer;
      this.mmu.joypad = this.joypad;
      this.mmu.apu = this.apu;
      this.mmu.ppu = this.ppu;
      this.mmu.loadROM(romData.subarray(0, Math.min(romData.length, 32768)));
      this.initializePostBootIO();
      this.cpu = new CPU(this.mmu);
    }
    initializePostBootIO() {
      const ioDefaults = [
        [65280, 207],
        [65285, 0],
        [65286, 0],
        [65287, 0],
        [65296, 128],
        [65297, 191],
        [65298, 243],
        [65300, 191],
        [65302, 63],
        [65303, 0],
        [65305, 191],
        [65306, 127],
        [65307, 255],
        [65308, 159],
        [65310, 191],
        [65312, 255],
        [65313, 0],
        [65314, 0],
        [65315, 191],
        [65316, 119],
        [65317, 243],
        [65318, 241],
        [65344, 145],
        [65346, 0],
        [65347, 0],
        [65349, 0],
        [65351, 252],
        [65352, 255],
        [65353, 255],
        [65354, 0],
        [65355, 0],
        [65535, 0]
      ];
      for (const [address, value] of ioDefaults) {
        this.mmu.writeByte(address, value);
      }
    }
    requestInterrupt(mask) {
      const ifReg = this.mmu.readByte(65295);
      const next = ifReg | mask & 31;
      if (next !== ifReg) {
        this.mmu.writeByte(65295, next);
      }
    }
    tickPeripherals(cycles) {
      if (this.timer.tick(cycles)) {
        this.requestInterrupt(4);
      }
      const ppuResult = this.ppu.tick(cycles);
      if (ppuResult.requestVBlankInterrupt) {
        this.requestInterrupt(1);
      }
      if (ppuResult.requestStatInterrupt) {
        this.requestInterrupt(2);
      }
      this.apu.tick(cycles);
      if (this.joypad.isInterruptRequested()) {
        this.requestInterrupt(16);
      }
    }
    runFrame() {
      let cyclesThisFrame = this.cycleDebt;
      while (cyclesThisFrame < CYCLES_PER_FRAME) {
        const cycles = this.cpu.step();
        cyclesThisFrame += cycles;
        this.tickPeripherals(cycles);
      }
      this.cycleDebt = cyclesThisFrame - CYCLES_PER_FRAME;
      return this.ppu.getFramebuffer();
    }
    runFrames(count) {
      let fb = this.ppu.getFramebuffer();
      for (let i = 0;i < count; i++) {
        fb = this.runFrame();
      }
      return fb;
    }
    pressButton(button) {
      this.joypad.pressButton(button);
    }
    releaseButton(button) {
      this.joypad.releaseButton(button);
    }
    pressButtonForFrames(button, frames) {
      this.joypad.pressButton(button);
      let fb = this.ppu.getFramebuffer();
      for (let i = 0;i < frames; i++) {
        fb = this.runFrame();
      }
      this.joypad.releaseButton(button);
      return fb;
    }
    getFramebuffer() {
      return this.ppu.getFramebuffer();
    }
    setAudioOutputEnabled(enabled) {
      this.apu.setOutputEnabled(enabled);
    }
    getAudioSampleRate() {
      return this.apu.getSampleRate();
    }
    consumeAudioSamples(maxFrames) {
      return this.apu.consumeSamples(maxFrames);
    }
    getQueuedAudioSampleFrames() {
      return this.apu.getQueuedSampleFrames();
    }
    reset() {
      this.cartridge = Cartridge.fromROM(this.romData);
      this.mmu = new MMU;
      this.timer = new Timer;
      this.joypad = new Joypad;
      this.ppu = new PPU(this.mmu);
      this.apu = new APU;
      this.mmu.cartridge = this.cartridge;
      this.mmu.timer = this.timer;
      this.mmu.joypad = this.joypad;
      this.mmu.apu = this.apu;
      this.mmu.ppu = this.ppu;
      this.mmu.loadROM(this.romData.subarray(0, Math.min(this.romData.length, 32768)));
      this.initializePostBootIO();
      this.cpu = new CPU(this.mmu);
      this.cycleDebt = 0;
    }
    serialize() {
      const cpuState = this.cpu.serialize();
      const mmuState = this.mmu.serialize();
      const ppuState = this.ppu.serialize();
      const timerState = this.timer.serialize();
      const joypadState = this.joypad.serialize();
      const cartState = this.cartridge.serialize();
      const apuState = this.apu.serialize();
      const headerSize = 7 * 4;
      const totalSize = headerSize + cpuState.length + mmuState.length + ppuState.length + timerState.length + joypadState.length + cartState.length + apuState.length;
      const buffer = new Uint8Array(totalSize);
      const view = new DataView(buffer.buffer);
      view.setUint32(0, cpuState.length, true);
      view.setUint32(4, mmuState.length, true);
      view.setUint32(8, ppuState.length, true);
      view.setUint32(12, timerState.length, true);
      view.setUint32(16, joypadState.length, true);
      view.setUint32(20, cartState.length, true);
      view.setUint32(24, apuState.length, true);
      let offset = headerSize;
      buffer.set(cpuState, offset);
      offset += cpuState.length;
      buffer.set(mmuState, offset);
      offset += mmuState.length;
      buffer.set(ppuState, offset);
      offset += ppuState.length;
      buffer.set(timerState, offset);
      offset += timerState.length;
      buffer.set(joypadState, offset);
      offset += joypadState.length;
      buffer.set(cartState, offset);
      offset += cartState.length;
      buffer.set(apuState, offset);
      return buffer;
    }
    static deserialize(romData, state) {
      const MIN_HEADER_SIZE = 28;
      if (state.length < MIN_HEADER_SIZE) {
        throw new Error(`Emulator state buffer too short: expected at least ${MIN_HEADER_SIZE} bytes, got ${state.length}`);
      }
      const emu = new Emulator(romData);
      const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
      const cpuLen = view.getUint32(0, true);
      const mmuLen = view.getUint32(4, true);
      const ppuLen = view.getUint32(8, true);
      const timerLen = view.getUint32(12, true);
      const joypadLen = view.getUint32(16, true);
      const cartLen = view.getUint32(20, true);
      const apuLen = view.getUint32(24, true);
      let offset = MIN_HEADER_SIZE;
      const cpuState = state.subarray(offset, offset + cpuLen);
      offset += cpuLen;
      const mmuState = state.subarray(offset, offset + mmuLen);
      offset += mmuLen;
      const ppuState = state.subarray(offset, offset + ppuLen);
      offset += ppuLen;
      const timerState = state.subarray(offset, offset + timerLen);
      offset += timerLen;
      const joypadState = state.subarray(offset, offset + joypadLen);
      offset += joypadLen;
      const cartState = state.subarray(offset, offset + cartLen);
      offset += cartLen;
      const apuState = apuLen > 0 ? state.subarray(offset, offset + apuLen) : null;
      const cart = Cartridge.deserialize(cartState, romData);
      const timer = Timer.deserialize(timerState);
      const joypad = Joypad.deserialize(joypadState);
      const apu = apuState ? APU.deserialize(apuState) : new APU;
      const mmu = MMU.deserialize(mmuState);
      mmu.cartridge = cart;
      mmu.timer = timer;
      mmu.joypad = joypad;
      mmu.apu = apu;
      const cpu = CPU.deserialize(cpuState, mmu);
      const ppu = PPU.deserialize(ppuState, mmu);
      mmu.ppu = ppu;
      emu.cartridge = cart;
      emu.mmu = mmu;
      emu.timer = timer;
      emu.joypad = joypad;
      emu.apu = apu;
      emu.cpu = cpu;
      emu.ppu = ppu;
      return emu;
    }
  }

  // gboy.ts/entry.ts
  globalThis.GBEmu = { Emulator, Button };
})();

if (typeof module !== "undefined" && module.exports) module.exports = globalThis.GBEmu;
