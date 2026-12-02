#!/bin/sh
# compilation du moteur GRAFCET DUO pour Arduino Uno / Nano (ATmega328P)
cd "$(dirname "$0")"
avr-gcc -mmcu=atmega328p -DF_CPU=16000000UL -Os -Wall -Wextra -o gdrt.elf gdrt.c && avr-objcopy -O ihex -R .eeprom gdrt.elf gdrt.hex && avr-size gdrt.elf
