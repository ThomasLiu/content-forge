import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { initDatabase, topicRepository, closeDatabase } from '../../src/infrastructure/persistence/Database';
import { createTopic } from '../../src/domain/entities/Topic';
import { tmpdir } from 'os';
import { join } from 'path';

describe('Database', () => {
  const dbPath = join(tmpdir(), 'test-content-forge.db');
  
  beforeEach(() => {
    initDatabase(dbPath);
  });
  
  afterEach(() => {
    closeDatabase();
  });
  
  describe('Topic Repository', () => {
    it('should insert and retrieve a topic', () => {
      const topic = createTopic({
        title: 'Test Topic',
        url: 'https://example.com',
        source: 'hackernews',
        summary: 'Test summary',
      });
      
      topicRepository.insert(topic);
      
      const found = topicRepository.findById(topic.id);
      
      expect(found).not.toBeNull();
      expect(found!.title).toBe('Test Topic');
      expect(found!.url).toBe('https://example.com');
      expect(found!.source).toBe('hackernews');
    });
    
    it('should update topic status', () => {
      const topic = createTopic({
        title: 'Test',
        url: 'https://example.com',
        source: 'github',
        summary: '',
      });
      
      topicRepository.insert(topic);
      topicRepository.updateStatus(topic.id, 'selected');
      
      const found = topicRepository.findById(topic.id);
      expect(found!.status).toBe('selected');
    });
    
    it('should find top pending topics by score', () => {
      const topic1 = createTopic({
        title: 'Topic 1',
        url: 'https://example.com/1',
        source: 'rss',
        summary: '',
      });
      topic1.score = 7;
      
      const topic2 = createTopic({
        title: 'Topic 2',
        url: 'https://example.com/2',
        source: 'rss',
        summary: '',
      });
      topic2.score = 9;
      
      topicRepository.insert(topic1);
      topicRepository.insert(topic2);
      
      const topTopics = topicRepository.findTopPending(5);
      
      expect(topTopics.length).toBe(2);
      expect(topTopics[0].score).toBe(9);
      expect(topTopics[1].score).toBe(7);
    });
  });
});
