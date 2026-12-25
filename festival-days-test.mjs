import assert from 'node:assert/strict'
import {offers, price, verifyPrice} from './offers.mjs'
const cases = {
 HOLI20: ['2026-03-04','2027-03-22','2028-03-11','2029-03-01','2030-03-20'],
 DIWALI20: ['2026-11-08','2027-10-29','2028-10-17','2029-11-05','2030-10-26']
}
for(const [code,days] of Object.entries(cases)){
 for(const date of days){
  const start=Date.parse(date+'T00:00:00+05:30')
  const end=start+86400000
  assert.equal(offers(start).coupons[0].code,code)
  assert.equal(offers(start).end,end)
  assert.throws(()=>price(500,code,start-1))
  assert.throws(()=>price(298,code,start))
  assert.equal(price(500,code.toLowerCase(),start).total,400)
  assert.equal(price(1000,code,end-1).discount,150)
  assert.throws(()=>verifyPrice(500,price(500,code,start),end))
  assert.equal(price(500,'PEACH10',start).total,450)
 }
 console.log('PASS',code,'2026–2030, IST boundaries, minimum, discount, cap and expiry')
}
assert.equal(price(500,'TREAT20',Date.parse('2027-10-29T12:00:00+05:30')).discount,100)
console.log('PASS overlapping campaign')
