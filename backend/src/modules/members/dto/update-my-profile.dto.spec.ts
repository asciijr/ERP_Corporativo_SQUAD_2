import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateMyProfileDto } from './update-my-profile.dto';

async function courseErrorCount(course: unknown): Promise<number> {
  const dto = plainToInstance(UpdateMyProfileDto, { course });
  const errors = await validate(dto);
  return errors.filter((error) => error.property === 'course').length;
}

describe('UpdateMyProfileDto: course', () => {
  it.each([
    'Bacharelado em Ciência da Computação',
    'Bacharelado em Sistemas de Informação',
    'Outros',
  ])('should accept course %s', async (course) => {
    expect(await courseErrorCount(course)).toBe(0);
  });

  it('should keep course optional', async () => {
    expect(await courseErrorCount(undefined)).toBe(0);
  });

  it('should reject a course outside the allowed list', async () => {
    expect(await courseErrorCount('Engenharia Elétrica')).toBe(1);
  });
});
