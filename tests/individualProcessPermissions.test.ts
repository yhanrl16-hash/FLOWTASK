import assert from 'node:assert/strict';
import {authorizeProcessAction,type AccountProfile} from '../src/services/accessPolicy';

const profile={active:true,role:'Responsável',processPermissions:['edit','approve']} as AccountProfile;
assert.equal(authorizeProcessAction(profile,'approve'),true);
assert.equal(authorizeProcessAction(profile,'decide_approval'),false);
assert.equal(authorizeProcessAction(profile,'pause_sla'),false);
assert.equal(authorizeProcessAction(profile,'delete'),false);
assert.equal(authorizeProcessAction({...profile,processPermissions:['edit','pause_sla']},'pause_sla'),true);
assert.equal(authorizeProcessAction({...profile,processPermissions:['edit','decide_approval']},'approve'),false);
assert.equal(authorizeProcessAction({...profile,processPermissions:['edit','decide_approval']},'decide_approval'),true);
assert.equal(authorizeProcessAction({...profile,processPermissions:[],canEditProcesses:true},'edit'),true);
assert.equal(authorizeProcessAction({...profile,active:false,role:'Administrador'},'edit'),false);
assert.equal(authorizeProcessAction({...profile,role:'Administrador'},'decide_approval'),true);
