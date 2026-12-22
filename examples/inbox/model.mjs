// Invented support mail and the plain rules that sort it. No model is involved.
import {createMemory} from '../../src/memory.js'
import {random} from '../random.mjs'

export const teams = {
  billing:'invoice charged refund card payment receipt subscription price twice plan',
  bugs:'crash error broken freezes blank fails wrong export button screen',
  access:'password login locked code account sign reset email verify',
  ideas:'wish please add feature would love idea dark mode shortcut suggestion'
}
const people = ['Ida','Tomas','Wen','Farah','Lucie','Oskar','Mina','Jonah','Priya','Sol']
const mails = {
  billing:['I was charged twice for the same subscription.','The receipt shows the wrong price for my plan.','Please refund the last invoice, I cancelled in time.','My card payment went through but the plan is still free.'],
  bugs:['The export button fails with an error.','The app shows a blank screen after the update.','Search freezes when I type quickly.','The crash happens when I open two files.'],
  access:['My account is locked and the reset email never arrives.','The login code is always rejected.','I cannot sign in with my new password.','How do I verify a second email for my account?'],
  ideas:['I would love a dark mode.','Please add a shortcut for the search.','An idea: let me pin my favourite files.','I wish the list could show more columns, a small feature.']
}
const urgent = [' Production is down for us.',' This is urgent, we have a deadline today.',' We are losing orders right now.']
const replies = {
  billing:'I have passed this to billing with your last invoice attached.',bugs:'Thank you for the report. Which version do you use?',
  access:'I have started an account check. A new code is on its way.',ideas:'Thank you, I added your vote to the idea list.'
}
export function makeInbox(seed, count=12) {
  const r = random(seed), out = [], fresh = Object.entries(mails).flatMap(([team,list]) => list.map(text => ({team,text})))
  for (let i = 0; i < count; i++) {
    const again = i > 3 && r() < .2 ? r.pick(out.filter(m => !m.copyOf)) : null
    // Each sentence is used once, so that only planted copies are copies.
    const {team,text} = again ?? fresh.splice(Math.floor(r()*fresh.length),1)[0], hot = again ? again.hot : r() < .25
    out.push({id:'m'+(i+1),from:r.pick(people),team,hot,copyOf:again?.id ?? null,text:again ? text.replace(/\.$/,'')+', again.' : text+(hot ? r.pick(urgent) : '')})
  }
  return out
}
const guide = createMemory(Object.entries(teams).map(([id,text]) => ({id,text})))
export const route = text => guide.search(text)[0]?.id ?? 'ideas'
export const isUrgent = text => /\b(?:urgent|deadline|down|losing|immediately)\b/i.test(text)
const words = text => new Set(text.toLowerCase().match(/\p{L}{3,}/gu))
export function findCopy(mail, earlier) {
  const mine = words(mail.text)
  return earlier.find(other => { const theirs = words(other.text), both = [...mine].filter(w => theirs.has(w)).length; return both/Math.max(mine.size,theirs.size) > .75 }) ?? null
}
export const answer = (mail, team) => `Hi ${mail.from}. ${replies[team]}`
