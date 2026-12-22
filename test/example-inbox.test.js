import test from 'node:test'
import assert from 'node:assert/strict'
import {makeInbox, route, isUrgent, findCopy} from '../examples/inbox/model.mjs'

test('every generated message reaches its team, and urgency and copies are seen',()=>{
  for (let seed = 1; seed <= 200; seed++) {
    const mails = makeInbox(seed)
    assert.equal(mails.length,12)
    mails.forEach((mail,i) => {
      assert.equal(route(mail.text),mail.team,`seed ${seed}: ${mail.text}`); assert.equal(isUrgent(mail.text),mail.hot,`seed ${seed}: ${mail.text}`)
      assert.equal(Boolean(findCopy(mail,mails.slice(0,i))),Boolean(mail.copyOf),`seed ${seed}: ${mail.text}`)
    })
  }
})
