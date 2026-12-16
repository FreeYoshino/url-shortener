import { Controller, Get, Header } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';

const ROBOTS_TXT = 'User-agent: *\nDisallow: /\n';

/**
 * Serves `/robots.txt` disallowing all crawlers on the public demo.
 */
@Controller()
export class RobotsController {
  @Get('robots.txt')
  @SkipThrottle()
  @Header('Content-Type', 'text/plain; charset=utf-8')
  getRobots(): string {
    return ROBOTS_TXT;
  }
}
