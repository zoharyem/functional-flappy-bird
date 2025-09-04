import { State, Body } from "./types.ts";
import { createBirb, createPipeSet, Constants, moveObj } from "./main.ts";

// outlines a class template for classes that represent an action.
// Action applies a state change to the game. for example, creating a new object
// sampled from class asteriods example
export interface Action {
    apply(s: State): State;
}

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

export class GameOver implements Action {
    constructor() {}
    apply = (s: State): State => ({ ...s, gameEnd: true });
}

// an action that spawns a pipe in the game, returning a new state from the apply fucntion.
export class GamePipeSpawn implements Action {
    constructor(
        public readonly gap_y: number,
        public readonly gap_height: number,
    ) {}
    apply = (s: State): State => ({
        ...s,
        gamePipes: s.gamePipes.concat(
            createPipeSet(s, this.gap_y, this.gap_height),
        ),
        objCount: s.objCount + 2,
        passedRecentPipe: false,
    });
}

// an action triggers a tick in the game
export class Tick implements Action {
    readonly rand: number;

    constructor(rand: number) {
        this.rand = rand + 1;
    }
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
                    s.birb.yPos + s.birb.yVelocity > Constants.GROUND // if the birds new position is below the ground
                        ? Constants.GROUND
                        : Constants.CEILING > s.birb.yPos + s.birb.yVelocity // if the birds new position is above the ceiling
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
                    ? rand * 10 * birbCollidedboarder //s.birb.yVelocity: // multipled random * birbCollidedboarder
                    : birbCollidedPipe
                      ? rand * 10 * birbCollidedPipe
                      : s.birb.yVelocity,
            },
            lives:
                birbCollidedboarder || birbCollidedPipe ? s.lives - 1 : s.lives,
        };
    };
}
