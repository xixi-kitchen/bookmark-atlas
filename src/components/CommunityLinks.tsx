import { ArrowUpRight, BookOpen, Github, Globe2, Heart, Mail, MessageSquare } from 'lucide-react';
import { getUiLanguage } from '../i18n';
import supportConfig from '../support/support-entry.json';
import { getProjectSupportUrl } from '../support/config.mjs';
import { getCompatibilityUrl } from '../webCompatibility/rules';
import './CommunityLinks.css';

export function ProjectSupportLink() {
  const locale = getUiLanguage();
  const supportUrl = getProjectSupportUrl(supportConfig, locale);
  const chinese = locale === 'zh-CN';
  if (!supportUrl) return null;

  return (
    <a className="settings-project-support" href={supportUrl} target="_blank" rel="noopener noreferrer">
      <Heart className="settings-project-support__icon" size={17} aria-hidden="true" />
      <span>{chinese ? '支持项目' : 'Support this project'}</span>
      <ArrowUpRight className="settings-project-support__arrow" size={15} aria-hidden="true" />
    </a>
  );
}

export function CommunityLinks() {
  const chinese = getUiLanguage() === 'zh-CN';
  const browserPath = import.meta.env.BROWSER === 'edge' ? 'edge/' : '';

  return (
    <nav className="community-links" aria-label={chinese ? '社区与在线帮助' : 'Community and online help'}>
      <a className="settings-menu__action community-links__link"
        href={`https://xixi-kitchen.github.io/bookmark-atlas/${chinese ? 'zh/' : ''}${browserPath}guide.html#embeds`}
        target="_blank" rel="noopener noreferrer">
        <BookOpen size={16} aria-hidden="true" />
        <span>{chinese ? '网页嵌入教程' : 'Web embed guide'}</span>
      </a>
      <a className="settings-menu__action community-links__link"
        href={getCompatibilityUrl(chinese ? 'zh-CN' : 'en')}
        target="_blank" rel="noopener noreferrer">
        <Globe2 size={16} aria-hidden="true" />
        <span>{chinese ? '网站兼容性' : 'Website compatibility'}</span>
      </a>
      <a className="settings-menu__action community-links__link"
        href="https://github.com/xixi-kitchen/bookmark-atlas" target="_blank" rel="noopener noreferrer">
        <Github size={16} aria-hidden="true" />
        <span>{chinese ? '在 GitHub 收藏' : 'Star on GitHub'}</span>
      </a>
      <a className="settings-menu__action community-links__link"
        href="https://github.com/xixi-kitchen/bookmark-atlas/issues/new/choose" target="_blank" rel="noopener noreferrer">
        <MessageSquare size={16} aria-hidden="true" />
        <span>{chinese ? '反馈问题 / 申请网站适配' : 'Report an issue / request site support'}</span>
      </a>
      <a className="settings-menu__action community-links__link" href="mailto:xixikitchen@gmail.com">
        <Mail size={16} aria-hidden="true" />
        <span>
          {chinese ? '通过邮件反馈 / 申请网站适配' : 'Email feedback / request site support'}
          <small className="community-links__email-address">xixikitchen@gmail.com</small>
        </span>
      </a>
      <p className="community-links__hint">{chinese
        ? '已适配 B站和 YouTube。其他网站可提交网址申请适配；并非所有网站都能嵌入。'
        : 'Bilibili and YouTube are adapted. Submit a URL to request another site; site restrictions may still apply.'}</p>
    </nav>
  );
}
