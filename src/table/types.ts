import type { Story,Finish } from '../lab/stories'
export type Card=Pick<Story,'id'|'title'|'book'|'group'|'chapter'|'premise'|'player'|'palette'>&{lines:string[]}
export type Setup={catalog:Card[];standalone:boolean}
type Answer={who:number;level:number;other:number;why:string}
type Guess={id:string;first?:{who:number};forecast?:Answer;vote?:number;target?:string}
export type Seat=Guess&{name:string;online:boolean;ready:boolean;listen?:number;take?:string}
export type Actor={name:string;part:string;line:string;face:string;secret?:string;guard?:string;need?:string}
export type Room={
 code:string;round:string;rev:number;expires:number;step:'wait'|'think'|'vote'|'done';story:string;open:number
 me:Guess&{host:boolean}
 roster:Seat[]
 roles:Actor[]
 aside?:{who:number;text:string}
 dialogue?:{first:number;answer:string;next:number;reaction:string;options:string[]}
 insight?:{ends:Finish[];under:string;echo:string[];thought:string;probe:string;topic:string}
}
export type Send=(action:string,fields?:object)=>Promise<void>
export type Stage={room:Room;send:Send;card:Card;busy:boolean}
export const local=location.hostname==='127.0.0.1'||location.hostname==='localhost'
export const link=(code:string)=>location.origin+'/table.html#join='+code
export const mainSite=location.origin==='http://127.0.0.1:4174'?'http://127.0.0.1:4173':''
export const letter=(i:number)=>'ABC'[i]
