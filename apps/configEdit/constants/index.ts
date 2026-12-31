/**
 * code 分实体字符集约束：与 Qt 侧 capture_db 写入校验同源镜像
 * （EVENT_TYPE_CODE_PATTERN / ENTITY_CODE_PATTERN），前端仅新建态内联拦截。
 */

/** 事件类型：小写蛇形分段、点分层级（如 session.login / a_b.action） */
export const EVENT_TYPE_CODE_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/;
export const EVENT_TYPE_CODE_MESSAGE = '须小写蛇形分段、点分层级（如 session.login）';

/** 规则/sink：全大写蛇形实体身份（如 LOGIN_RULE / DEVIN_ACP_INBOX） */
export const ENTITY_CODE_PATTERN = /^[A-Z][A-Z0-9_]*$/;
export const ENTITY_CODE_MESSAGE = '须全大写蛇形（大写字母/数字/_，如 LOGIN_RULE）';
