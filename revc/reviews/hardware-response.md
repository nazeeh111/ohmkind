# Hardware review disposition

Fresh-context independent reader rc_review used the original packet. The following changes are lead-verified in code and manufacturing files. No fabricated or independent post-fix review is claimed.

1. Accepted. JIO, JTEST, the logic trunk and cold banks are now captive soldered pigtails. No headers are specified there. The shroud, retention, lead length, strain relief, orientation, PCB mating and rejection tests are still physical design gates.
2. Accepted. Latch in the blank state, shift a duplicate and check the actual echo before enabling indication. Inject single corruptions at transfers 1–26 and assert the bad lamp never appears. This tests the digital chain and cannot prove a physical lamp works.
3. Accepted. The parser discards all characters through LF after oversize input. A regression sends the exact review payload and a following valid command.
4. Accepted. The reference slots are 1, 4 and 7. Two references estimate the ADC transfer and a third resistor independently checks the result. The application rejects each of A0, A1 and A2 stuck high or low in the recorded-frame sweep. Reference drift and coupled physical faults remain unverified.
5. Accepted. Reserved 4067 inputs on the C selectors are now separate unconnected pads. Exhaustively enumerate 4,096 DIS/address combinations on the exported pin contract. An invalid combination cannot complete a two-ended path in the logical model. Leave DIS high. Validate float behavior, actual break interval and switch faults before commissioning.

The duplicate echo increases the theoretical floor to 14.592 ms for 26 × 96 SPI bits at 500 kbit/s plus 96 × 100 µs settling. The floor excludes ADC, USB and interpreter costs.
