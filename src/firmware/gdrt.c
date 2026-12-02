/* =====================================================================
   GRAFCET DUO — moteur d'exécution pour Arduino Uno / Nano (ATmega328P)
   Jacques Branas, avec Claude.ai — licence GNU GPL v3
   Le programme (GRAFCET ou ladder) est traduit par GRAFCET DUO en une
   petite suite d'instructions rangée en mémoire flash à l'adresse 0x4000.
   GRAFCET DUO téléverse ce moteur et le programme par le bootloader
   (protocole STK500), sans logiciel Arduino. Le moteur lit les entrées,
   exécute le programme, écrit les sorties et envoie toutes les 100 ms une
   trame de supervision (115200 bauds) : G;X=..;I=..;V=..;C=..;E=..;T=..;H=..
   ===================================================================== */
#include <avr/io.h>
#include <avr/interrupt.h>
#include <avr/pgmspace.h>
#include <avr/wdt.h>
#include <stdint.h>

#define PROG 0x4000u
#define NBITS 224
#define NPREV 96
#define MAXSTEPS 80
#define MAXCNT 16
#define MAXLT 16
#define STACK 48

/* ---------------------------------------------------------------- horloge 1 ms */
static volatile uint32_t ms_count;
ISR(TIMER0_COMPA_vect) { ms_count++; }
static uint32_t millis(void) { uint32_t m; uint8_t s = SREG; cli(); m = ms_count; SREG = s; return m; }

/* ---------------------------------------------------------------- liaison série (tampon circulaire) */
#define TXN 128
static volatile uint8_t txb[TXN];
static volatile uint8_t txh, txt;  /* indices modulo TXN */
ISR(USART_UDRE_vect) {
  if (txh == txt) { UCSR0B &= ~_BV(UDRIE0); return; }
  UDR0 = txb[txt]; txt = (uint8_t)((txt + 1) % TXN);
}
static void putc_(uint8_t c) {
  uint8_t n = (uint8_t)((txh + 1) % TXN);
  while (n == txt) { }               /* tampon plein : on attend */
  txb[txh] = c; txh = n;
  UCSR0B |= _BV(UDRIE0);
}
static void puts_(const char *s) { while (*s) putc_((uint8_t)*s++); }
static void putu(uint32_t v) { char b[11]; uint8_t i = 0; do { b[i++] = (char)('0' + v % 10); v /= 10; } while (v); while (i) putc_((uint8_t)b[--i]); }
static void puti(int16_t v) { if (v < 0) { putc_('-'); v = (int16_t)-v; } putu((uint16_t)v); }

/* ---------------------------------------------------------------- broches Arduino (0-13, A0-A5 = 14-19) */
static volatile uint8_t *pinr(uint8_t p) { return p < 8 ? &PIND : p < 14 ? &PINB : &PINC; }
static volatile uint8_t *ddr(uint8_t p) { return p < 8 ? &DDRD : p < 14 ? &DDRB : &DDRC; }
static volatile uint8_t *port(uint8_t p) { return p < 8 ? &PORTD : p < 14 ? &PORTB : &PORTC; }
static uint8_t pmask(uint8_t p) { return (uint8_t)_BV(p < 8 ? p : p < 14 ? p - 8 : p - 14); }

/* ---------------------------------------------------------------- programme */
static uint8_t rb(uint16_t a) { return pgm_read_byte((const uint8_t *)(uintptr_t)(PROG + a)); }
static uint16_t rw(uint16_t a) { return (uint16_t)(rb(a) | ((uint16_t)rb(a + 1) << 8)); }
static uint32_t rl(uint16_t a) { return (uint32_t)rw(a) | ((uint32_t)rw(a + 2) << 16); }

static uint8_t nbits, nprev, ni, no, ns, xb, nc, nlt, nv, mode;
static uint16_t oIn, oOut, oLt, oV, oInit, lInit, oCode, lCode, hash;
static uint8_t bits[NBITS], prev[NPREV];
static uint32_t tAct[MAXSTEPS];
static int16_t cnt[MAXCNT];
static uint32_t ltStart[MAXLT], ltEl[MAXLT];
static uint8_t ltCmd[MAXLT];
static uint8_t st[STACK];
static uint8_t sp;
static uint32_t now;

enum { PUSHB = 1, PUSHP, NOT_, AND_, OR_, PUSH0, PUSH1, TDONE, CCMP, STB, SETB, RSTB, ACTS, INCC, CLRC, EDGE, LTIM, LRT, TGLB, END = 0xFF };

static void push(uint8_t v) { if (sp < STACK) st[sp++] = v ? 1 : 0; }
static uint8_t pop(void) { return sp ? st[--sp] : 0; }

static void ltim(uint8_t t, uint8_t p) {
  uint16_t o = (uint16_t)(oLt + t * 6);
  uint8_t ty = rb(o), q = rb(o + 1);
  uint32_t ms = rl((uint16_t)(o + 2));
  uint8_t *Q = &bits[q];
  if (ty == 'A') {
    if (p) { if (!ltCmd[t]) ltStart[t] = now; ltEl[t] = now - ltStart[t]; if (ltEl[t] > ms) ltEl[t] = ms; *Q = ltEl[t] >= ms; }
    else { ltEl[t] = 0; *Q = 0; }
  } else if (ty == 'C') {
    if (p) { *Q = 1; ltEl[t] = 0; }
    else { if (ltCmd[t]) ltStart[t] = now; if (*Q) { ltEl[t] = now - ltStart[t]; if (ltEl[t] >= ms) *Q = 0; } }
  } else if (ty == 'B') {
    if (p && !ltCmd[t]) { *Q = 1; ltStart[t] = now; }
    if (*Q) { ltEl[t] = now - ltStart[t]; if (ltEl[t] >= ms) { *Q = 0; } }
  } else { /* L : clignotant */
    if (p) { if (!ltCmd[t]) { *Q = 1; ltStart[t] = now; } else if (ms && now - ltStart[t] >= ms) { *Q = !*Q; ltStart[t] += ms; } ltEl[t] = now - ltStart[t]; }
    else { *Q = 0; ltEl[t] = 0; }
  }
  ltCmd[t] = p;
}

static uint8_t cmpv(int16_t a, uint8_t op, int16_t b) {
  switch (op) { case 0: return a == b; case 1: return a != b; case 2: return a > b; case 3: return a < b; case 4: return a >= b; default: return a <= b; }
}

static void run(uint16_t pc, uint16_t len) {
  uint16_t end = (uint16_t)(pc + len);
  sp = 0;
  while (pc < end) {
    uint8_t op = rb(pc++), a, b, v;
    switch (op) {
      case PUSHB: push(bits[rb(pc++)]); break;
      case PUSHP: a = rb(pc++); push(a < NPREV ? prev[a] : 0); break;
      case NOT_: push(!pop()); break;
      case AND_: a = pop(); b = pop(); push(a && b); break;
      case OR_: a = pop(); b = pop(); push(a || b); break;
      case PUSH0: push(0); break;
      case PUSH1: push(1); break;
      case TDONE: { a = rb(pc++); uint32_t ms = rl(pc); pc += 4; push(bits[xb + a] && (now - tAct[a] >= ms)); break; }
      case CCMP: { a = rb(pc++); b = rb(pc++); int16_t k = (int16_t)rw(pc); pc += 2; push(cmpv(cnt[a], b, k)); break; }
      case STB: bits[rb(pc++)] = pop(); break;
      case SETB: a = rb(pc++); if (pop()) bits[a] = 1; break;
      case RSTB: a = rb(pc++); if (pop()) bits[a] = 0; break;
      case ACTS: a = rb(pc++); if (pop()) { bits[xb + a] = 1; tAct[a] = now; } break;
      case INCC: a = rb(pc++); if (pop()) cnt[a]++; break;
      case CLRC: a = rb(pc++); if (pop()) cnt[a] = 0; break;
      case EDGE: a = rb(pc++); v = pop(); push(v && !bits[a]); bits[a] = v; break;
      case LTIM: a = rb(pc++); ltim(a, pop()); break;
      case LRT: a = rb(pc++); if (pop()) { uint8_t q = rb((uint16_t)(oLt + a * 6 + 1)); bits[q] = 0; ltEl[a] = 0; ltStart[a] = now; } break;
      case TGLB: a = rb(pc++); if (pop()) bits[a] = !bits[a]; break;
      default: return;
    }
  }
}

static uint8_t load(void) {
  if (rb(0) != 'G' || rb(1) != 'D' || rb(2) != 1) return 0;
  uint16_t o = 3;
  nbits = rb(o++); nprev = rb(o++);
  ni = rb(o++); oIn = o; o = (uint16_t)(o + ni * 2);
  no = rb(o++); oOut = o; o = (uint16_t)(o + no);
  ns = rb(o++); xb = rb(o++);
  nc = rb(o++);
  nlt = rb(o++); oLt = o; o = (uint16_t)(o + nlt * 6);
  nv = rb(o++); oV = o; o = (uint16_t)(o + nv);
  mode = rb(o++);
  lInit = rw(o); o += 2; oInit = o; o = (uint16_t)(o + lInit);
  lCode = rw(o); o += 2; oCode = o; o = (uint16_t)(o + lCode);
  hash = rw(o);
  if (ns > MAXSTEPS || nc > MAXCNT || nlt > MAXLT || nprev > NPREV || nbits > NBITS) return 0;
  return 1;
}

static void frame(void) {
  uint8_t i;
  puts_("G;X=");
  for (i = 0; i < ns; i++) putc_(bits[xb + i] ? '1' : '0');
  puts_(";I=");
  for (i = 0; i < ni; i++) putc_(bits[i] ? '1' : '0');
  puts_(";V=");
  for (i = 0; i < nv; i++) putc_(bits[rb((uint16_t)(oV + i))] ? '1' : '0');
  puts_(";C=");
  for (i = 0; i < nc; i++) { if (i) putc_(','); puti(cnt[i]); }
  puts_(";E=");
  if (mode == 0) for (i = 0; i < ns; i++) { if (i) putc_(','); putu(bits[xb + i] ? now - tAct[i] : 0); }
  else for (i = 0; i < nlt; i++) { if (i) putc_(','); putu(ltEl[i]); }
  puts_(";T=");
  for (i = 0; i < nlt; i++) putc_(bits[rb((uint16_t)(oLt + i * 6 + 1))] ? '1' : '0');
  puts_(";H=");
  putu(hash);
  puts_("\r\n");
}

int main(void) {
  uint8_t i, ok;
  uint32_t last = 0, blink = 0;
  MCUSR = 0; wdt_disable();        /* le bootloader peut laisser le chien de garde actif */
  /* 1 ms : timer 0 en mode CTC, prédiviseur 64, 16 MHz / 64 / 250 */
  TCCR0A = _BV(WGM01); TCCR0B = _BV(CS01) | _BV(CS00); OCR0A = 249; TIMSK0 = _BV(OCIE0A);
  /* 115200 bauds (U2X) */
  UBRR0H = 0; UBRR0L = 16; UCSR0A = _BV(U2X0); UCSR0B = _BV(TXEN0); UCSR0C = _BV(UCSZ01) | _BV(UCSZ00);
  sei();
  ok = load();
  puts_("GD;RT=1;"); puts_(ok ? "PROG=OK" : "PROG=AUCUN"); puts_("\r\n");
  if (!ok) {                        /* pas de programme : la LED L clignote */
    *ddr(13) |= pmask(13);
    for (;;) { if (millis() - blink >= 500) { blink = millis(); *port(13) ^= pmask(13); puts_("GD;PROG=AUCUN\r\n"); } }
  }
  for (i = 0; i < ni; i++) {
    uint8_t p = rb((uint16_t)(oIn + i * 2)), f = rb((uint16_t)(oIn + i * 2 + 1));
    *ddr(p) &= (uint8_t)~pmask(p);
    if (f & 1) *port(p) |= pmask(p); else *port(p) &= (uint8_t)~pmask(p);
  }
  for (i = 0; i < no; i++) { uint8_t p = rb((uint16_t)(oOut + i)); *ddr(p) |= pmask(p); *port(p) &= (uint8_t)~pmask(p); }
  now = millis();
  run(oInit, lInit);
  for (;;) {
    now = millis();
    /* 1) entrées : actif = niveau haut, ou bas avec INPUT_PULLUP ; inversé pour un contact NF */
    for (i = 0; i < ni; i++) {
      uint8_t p = rb((uint16_t)(oIn + i * 2)), f = rb((uint16_t)(oIn + i * 2 + 1));
      uint8_t lvl = (*pinr(p) & pmask(p)) ? 1 : 0;
      uint8_t v = (f & 1) ? !lvl : lvl;
      bits[i] = (f & 2) ? !v : v;
    }
    /* 2) programme */
    run(oCode, lCode);
    /* 3) sorties */
    for (i = 0; i < no; i++) { uint8_t p = rb((uint16_t)(oOut + i)); if (bits[ni + i]) *port(p) |= pmask(p); else *port(p) &= (uint8_t)~pmask(p); }
    /* 4) mémoire du cycle (fronts) */
    for (i = 0; i < nprev; i++) prev[i] = bits[i];
    /* 5) supervision */
    if (now - last >= 100) { last = now; frame(); }
  }
}
