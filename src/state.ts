import { State, Body } from "./types.ts";
import { createBirb, createPipeSet, Constants, moveObj } from "./main.ts";

// outlines a class template for classes that represent an action.
// Action applies a state change to the game. for example, creating a new object
// sampled from class ***asteriods example***
export interface Action {
    apply(s: State): State;
}

/**
 * Action that makes the birb jump by setting its vertical velocity.
 */
export class Jump implements Action {
    constructor() {}
    apply = (s: State): State => ({
        ...s,
        birb: {
            ...s.birb,
            yVelocity: -10,
        },
    });
}

/**
 * Action that makes the game end by setting the gameEnd boolean to false.
 */
export class GameOver implements Action {
    constructor() {}
    apply = (s: State): State => ({ ...s, gameEnd: true });
}

/**
 * Action that spawns a new set of pipes in the game.
 * Updates the state with new pipes, increments object count,
 * and resets the passedRecentPipe flag.
 */
export class GamePipeSpawn implements Action {
    /**
     * Creates a new set of pipes.
     * @param gap_y The vertical centre position of the gap
     * @param gap_height The height of the gap
     */
    constructor(
        public readonly gap_y: number,
        public readonly gap_height: number,
    ) {}

    /**
     * Applies the pipe spawn action to the game state.
     * @param s - The current game state
     * @returns A new state with the spawned pipes.
     */
    apply = (s: State): State => ({
        ...s,
        gamePipes: s.gamePipes.concat(
            createPipeSet(s, this.gap_y, this.gap_height),
        ),
        objCount: s.objCount + 2,
        passedRecentPipe: false,
    });
}

/**
 * Action that advances the game by one tick.
 * Updates the positions of the birb and pipes by appling gravity and velocity,
 * checks for collisions, updates score, and handles game end conditions.
 */
export class Tick implements Action {
    readonly rand: number;

    /**
     * Creates a new Tick action with a random modifier for collision effects.
     * @param rand - A number used for randomizing collision velocity
     */
    constructor(rand: number) {
        this.rand = rand + 1; // 1 is added to scale the number above 0
    }

    /**
     * Applies the tick action to the game state.
     * @param s - The current game state
     * @returns A new state updated with pipe movements, birb position/velocity, collisions, score, and lives
     */
    apply = (s: State): State => {
        const expire = (body: Body): boolean => body.xPos + body.width < 0; // checks if the object has gone out of view
        const expiredPipes: ReadonlyArray<Body> = s.gamePipes.filter(expire);
        const activePipes: ReadonlyArray<Body> = s.gamePipes.filter(
            body => !expire(body),
        );

        const newState = Tick.handleCollisions(this.rand, {
            ...s,
            gamePipes: activePipes.map(moveObj),
            exit: expiredPipes,
            birb: {
                ...s.birb,
                yVelocity: s.birb.yVelocity + s.gravity,
                yPos:
                    s.birb.yPos + s.birb.yVelocity > Constants.GROUND
                        ? Constants.GROUND
                        : Constants.CEILING > s.birb.yPos + s.birb.yVelocity
                          ? Constants.CEILING
                          : s.birb.yPos + s.birb.yVelocity,
            },
            gameScore:
                !s.passedRecentPipe &&
                s.gamePipes.length > 0 &&
                s.gamePipes[s.gamePipes.length - 1].xPos < s.birb.xPos
                    ? s.gameScore + 1
                    : s.gameScore,
            passedRecentPipe:
                s.gamePipes.length > 0 &&
                s.gamePipes[s.gamePipes.length - 1].xPos < s.birb.xPos
                    ? true
                    : false,
            gameEnd: s.lives <= 0,
        });
        return newState;
    };

    /**
     * Handles collisions for the birb with pipes or game boundaries.
     * Adjusts birb velocity and reduces lives if a collision occurs.
     * @param rand - A number used for randomizing collision velocity
     * @param s - The current game state
     * @returns A new state reflecting collision effects
     */
    static handleCollisions = (rand: number, s: State): State => {
        const bodyOutOfYBounds = (body: Body): number | null =>
                body.yPos >= Constants.GROUND
                    ? -1
                    : body.yPos <= Constants.CEILING
                      ? 1
                      : 0,
            bodyCollidedbody = (bodyA: Body, bodyB: Body) =>
                !(
                    bodyA.xPos + bodyA.width < bodyB.xPos ||
                    bodyA.xPos > bodyB.xPos + bodyB.width ||
                    bodyA.yPos + bodyA.height < bodyB.yPos ||
                    bodyA.yPos > bodyB.yPos + bodyB.height
                ),
            birbCollidedboarder = bodyOutOfYBounds(s.birb),
            birbCollidedPipe = ((): number => {
                const collidedpipes = s.gamePipes.filter(pipe =>
                    bodyCollidedbody(pipe, s.birb),
                );
                return collidedpipes.length
                    ? collidedpipes[0].yPos === 0
                        ? 1
                        : -1
                    : 0;
            })();
        return {
            ...s,
            birb: {
                ...s.birb,
                yVelocity: birbCollidedboarder
                    ? rand * 10 * birbCollidedboarder
                    : birbCollidedPipe
                      ? rand * 10 * birbCollidedPipe
                      : s.birb.yVelocity,
            },
            lives:
                birbCollidedboarder || birbCollidedPipe ? s.lives - 1 : s.lives,
        };
    };
}
