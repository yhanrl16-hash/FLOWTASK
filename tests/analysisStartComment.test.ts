import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {ANALYSIS_START_COMMENT_ID,appendAnalysisStartComment} from '../src/utils/conferenceWorkClock';

const task={comments:[],currentStageStartedAt:'2026-11-20T15:00:00.000Z'} as unknown as ProcessTask;
const at='2026-11-25T19:12:34.000Z';
const started=appendAnalysisStartComment(task,at,'Pessoa de teste');
assert.equal(started.comments.length,1);
assert.equal(started.comments[0].id,ANALYSIS_START_COMMENT_ID);
assert.equal(started.comments[0].authorName,'Sistema');
assert.equal(started.comments[0].createdAt,at);
assert.match(started.comments[0].content,/25\/11\/2026.*16:12:34/);
assert.equal(started.currentStageStartedAt,task.currentStageStartedAt);
assert.equal(appendAnalysisStartComment(started,'2026-11-26T12:00:00Z','Outra pessoa'),started);
const deleted={...task,deletedCommentIds:[ANALYSIS_START_COMMENT_ID]};
assert.equal(appendAnalysisStartComment(deleted,at,'Pessoa de teste'),deleted);
assert.equal(appendAnalysisStartComment(task,'inválido','Pessoa de teste'),task);
